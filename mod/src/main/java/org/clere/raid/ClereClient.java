package org.clere.raid;

import com.google.gson.*;
import net.fabricmc.fabric.api.client.command.v2.ClientCommandRegistrationCallback;
import static net.fabricmc.fabric.api.client.command.v2.ClientCommandManager.literal;
import net.minecraft.class_320;
import com.mojang.authlib.minecraft.MinecraftSessionService;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.loader.api.FabricLoader;
import net.fabricmc.fabric.api.client.message.v1.ClientReceiveMessageEvents;
import net.minecraft.class_2561;
import net.minecraft.class_2568;
import net.minecraft.class_2583;
import net.minecraft.class_310;
import java.io.*;
import java.net.*;
import java.net.http.*;
import java.nio.file.*;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.Pattern;

/** Fabric 1.21.11 client. Minecraft references use stable intermediary mappings. */
public final class ClereClient implements ClientModInitializer {
    private static final String SITE = "https://wynn.clere.org";
    private static final Pattern VALID_NAME = Pattern.compile("[A-Za-z0-9_]{3,16}");
    private static final Pattern HOVER_NAME = Pattern.compile("(?i)(?:real (?:user)?name(?: is|:))\\s*([A-Za-z0-9_]{3,16})");
    private static final System.Logger LOG = System.getLogger("Clere");
    private final Path path = FabricLoader.getInstance().getConfigDir().resolve("clere.properties");
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5))
        .followRedirects(HttpClient.Redirect.NEVER).build();
    private final ThreadPoolExecutor executor = new ThreadPoolExecutor(1, 1, 0L, TimeUnit.MILLISECONDS,
        new ArrayBlockingQueue<>(16), r -> { Thread t = new Thread(r, "clere-reporter"); t.setDaemon(true); return t; },
        new ThreadPoolExecutor.AbortPolicy());
    private final Map<String, Long> recent = new HashMap<>();

    // Only accessed on the single reporting thread. Never persisted.
    private final Set<String> reporters = loadReporters();
    private UUID authenticated;

    private static Set<String> loadReporters() {
        try (var input = ClereClient.class.getResourceAsStream("/clere-reporters.txt")) {
            if (input == null) return Set.of();
            return Set.copyOf(new BufferedReader(new InputStreamReader(input, java.nio.charset.StandardCharsets.US_ASCII)).lines().toList());
        } catch (IOException | UncheckedIOException ex) {
            return Set.of();
        }
    }
    private String sessionToken;

    @Override public void onInitializeClient() {
        try { createConfig(); } catch (IOException e) { LOG.log(System.Logger.Level.WARNING, "Clere configuration could not be created"); }
        ClientCommandRegistrationCallback.EVENT.register((dispatcher, access) ->
            dispatcher.register(literal("clere")
                .then(literal("on").executes(ctx -> setEnabled(true)))
                .then(literal("off").executes(ctx -> setEnabled(false)))));
        // Observe server notices before other mods can hide them. Always preserve chat.
        ClientReceiveMessageEvents.ALLOW_GAME.register((message, overlay) -> {
            if (!overlay && isWynncraft()) {
                try { observe(message); } catch (RuntimeException failure) {
                    LOG.log(System.Logger.Level.WARNING, "Clere could not process a system notice");
                }
            }
            return true;
        });
    }

    private int setEnabled(boolean enabled) {
        try {
            var cfg = settings();
            cfg.remove("reporter_token");
            cfg.setProperty("enabled", Boolean.toString(enabled));
            try (Writer writer = Files.newBufferedWriter(path)) {
                cfg.store(writer, "Clere raid reporting");
            }
            notifyClient(enabled ? "Raid reporting enabled." : "Raid reporting disabled.");
            return 1;
        } catch (IOException ex) {
            notifyClient("Could not save reporting preferences.");
            return 0;
        }
    }

    private boolean isWynncraft() {
        var client = class_310.method_1551();
        var s = client.method_1558();
        if (s == null || s.field_3761 == null || client.field_1724 == null) return false;
        String host = s.field_3761.trim().toLowerCase(Locale.ROOT).replaceFirst(":\\d+$", "").replaceFirst("\\.$", "");
        return host.equals("wynncraft.com") || host.endsWith(".wynncraft.com");
    }

    private void observe(class_2561 message) {
        String plain = message.getString();
        if (plain.length() > 2000 || !plain.contains("finished") || !plain.contains("claimed")) return;
        var names = new HashMap<String,String>();
        message.method_27658((style, part) -> {
            String value = style.method_10955();
            if (style.method_10969() instanceof class_2568.class_10613 hover) {
                var found = HOVER_NAME.matcher(hover.comp_3510().getString());
                if (found.find()) value = found.group(1);
            }
            if (value != null && VALID_NAME.matcher(value).matches()) names.put(Announcement.clean(part), value);
            return Optional.empty();
        }, class_2583.field_24360);
        Announcement.read(plain, names).ifPresent(raid -> {
            var client = class_310.method_1551();
            var account = client.method_1548();
            if (!reporters.contains(account.method_44717().toString())) return;
            var service = client.method_73361().comp_837();
            try { executor.execute(() -> report(raid, account, service)); }
            catch (RejectedExecutionException ex) { notifyClient("Reporting queue is full; raid not sent."); }
        });
    }

    private void createConfig() throws IOException {
        Files.createDirectories(path.getParent());
        if (Files.notExists(path)) {
            Files.writeString(path, "# Clere reports only Wynncraft guild raid completion events.\n"
                + "enabled=true\nnotifications=true\n",
                StandardOpenOption.CREATE_NEW);
        }
    }

    private Properties settings() throws IOException {
        var p = new Properties();
        try (Reader reader = Files.newBufferedReader(path)) { p.load(reader); }
        return p;
    }

    private JsonObject auth(String route, JsonObject payload) throws Exception {
        var req = HttpRequest.newBuilder(URI.create(SITE + "/api/auth/" + route))
            .timeout(Duration.ofSeconds(12)).header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(payload.toString())).build();
        var response = http.send(req, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() == 403) {
            notifyClient("This Minecraft account is not authorized to report.");
            return null;
        }
        if (response.statusCode() != 200) throw new IOException("Minecraft verification failed");
        return JsonParser.parseString(response.body()).getAsJsonObject();
    }

    private String login(class_320 account, MinecraftSessionService service) throws Exception {
        UUID id = account.method_44717();
        var identity = new JsonObject();
        identity.addProperty("account", id.toString());
        identity.addProperty("username", account.method_1676());
        var challenge = auth("start", identity);
        if (challenge == null) return null;
        String serverId = challenge.get("server_id").getAsString();
        if (!serverId.matches("[0-9a-f]{40}")) throw new IOException("Invalid challenge");
        // Minecraft's access token goes only to the built-in Mojang session service.
        service.joinServer(id, account.method_1674(), serverId);
        var proof = new JsonObject();
        proof.addProperty("proof", challenge.get("proof").getAsString());
        var response = auth("verify", proof);
        if (response == null) return null;
        authenticated = id;
        sessionToken = response.get("token").getAsString();
        return sessionToken;
    }

    private void report(Announcement raid, class_320 account, MinecraftSessionService service) {
        try {
            var cfg = settings();
            if (!Boolean.parseBoolean(cfg.getProperty("enabled", "true"))) return;
            String token = Objects.equals(authenticated, account.method_44717()) ? sessionToken : null;
            long now = System.currentTimeMillis();
            recent.values().removeIf(t -> now - t > 60000L);
            var sorted = raid.names().stream().map(n -> n.toLowerCase(Locale.ROOT)).sorted().toList();
            var key = account.method_44717() + "|" + raid.raid() + "|" + sorted + "|" + raid.partySize() + "|" + raid.aspects()
                + "|" + raid.emeralds() + "|" + raid.guildXp() + "|" + raid.seasonalRating();
            if (recent.containsKey(key)) return;

            if (token == null) token = login(account, service);
            if (token == null) return;
            var participants = new JsonArray();
            raid.names().forEach(participants::add);
            var body = new JsonObject();
            body.addProperty("report_id", UUID.randomUUID().toString());
            body.addProperty("raid_type", raid.raid());
            body.add("players", participants);
            body.addProperty("party_size", raid.partySize());
            body.addProperty("aspects", raid.aspects());
            body.addProperty("emeralds", raid.emeralds());
            body.addProperty("guild_xp", raid.guildXp());
            body.addProperty("seasonal_rating", raid.seasonalRating());
            if (!Boolean.parseBoolean(settings().getProperty("enabled", "true"))) return;
            var answer = submit(token, body);
            if (answer.statusCode() == 401) {
                sessionToken = null;
                token = login(account, service);
                if (token == null) return;
                answer = submit(token, body);
            }
            if (answer.statusCode() >= 200 && answer.statusCode() < 300) {
                recent.put(key, System.currentTimeMillis());
                if (Boolean.parseBoolean(cfg.getProperty("notifications", "true"))) {
                    String result = JsonParser.parseString(answer.body()).getAsJsonObject().get("status").getAsString();
                    notifyClient(result.equals("duplicate") ? "Raid already recorded." : "Guild raid recorded.");
                }
            } else notifyClient("Raid not recorded (" + answer.statusCode() + ").");
        } catch (Exception e) {
            if (e instanceof InterruptedException) Thread.currentThread().interrupt();
            notifyClient("Raid report unavailable; no chat log was uploaded.");
        }
    }

    private HttpResponse<String> submit(String token, JsonObject body) throws IOException, InterruptedException {
        var req = request("/api/raids", token).header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(body.toString())).build();
        try { return http.send(req, HttpResponse.BodyHandlers.ofString()); }
        catch (IOException transientError) { return http.send(req, HttpResponse.BodyHandlers.ofString()); }
    }

    private HttpRequest.Builder request(String route, String token) {
        return HttpRequest.newBuilder(URI.create(SITE + route)).timeout(Duration.ofSeconds(12))
            .header("Authorization", "Bearer " + token).header("User-Agent", "Clere/0.4.0 Minecraft/1.21.11");
    }

    private void notifyClient(String note) {
        LOG.log(System.Logger.Level.INFO, note);
        var client = class_310.method_1551();
        client.execute(() -> {
            if (client.field_1724 != null) client.field_1724.method_7353(class_2561.method_43470("[Clere] " + note), false);
        });
    }
}
