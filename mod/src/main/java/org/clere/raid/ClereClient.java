package org.clere.raid;

import com.google.gson.*;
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

    @Override public void onInitializeClient() {
        try { createConfig(); } catch (IOException e) { LOG.log(System.Logger.Level.WARNING, "Clere configuration could not be created"); }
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
            try { executor.execute(() -> report(raid)); }
            catch (RejectedExecutionException ex) { notifyClient("Reporting queue is full; raid not sent."); }
        });
    }

    private void createConfig() throws IOException {
        Files.createDirectories(path.getParent());
        if (Files.notExists(path)) {
            Files.writeString(path, "# Clere reports only Wynncraft guild raid completion events.\n"
                + "# Enable only after receiving a reporter token from your guild administrator.\n"
                + "enabled=false\nreporter_token=\nnotifications=true\n",
                StandardOpenOption.CREATE_NEW);
        }
    }

    private Properties settings() throws IOException {
        var p = new Properties();
        try (Reader reader = Files.newBufferedReader(path)) { p.load(reader); }
        return p;
    }

    private void report(Announcement raid) {
        try {
            var cfg = settings();
            if (!Boolean.parseBoolean(cfg.getProperty("enabled", "false"))) return;
            String token = cfg.getProperty("reporter_token", "").strip();
            if (token.length() < 32 || token.length() > 200) {
                notifyClient("Reporter token missing. Edit config/clere.properties."); return;
            }
            long now = System.currentTimeMillis();
            recent.values().removeIf(t -> now - t > 60000L);
            var sorted = raid.names().stream().map(n -> n.toLowerCase(Locale.ROOT)).sorted().toList();
            var key = raid.raid() + "|" + sorted + "|" + raid.partySize() + "|" + raid.aspects()
                + "|" + raid.emeralds() + "|" + raid.guildXp() + "|" + raid.seasonalRating();
            if (recent.containsKey(key)) return;

            // Fetch consent configuration BEFORE creating the report. Never send raw chat.
            var consent = http.send(request("/api/reporters/config", token).GET().build(), HttpResponse.BodyHandlers.ofString());
            if (consent.statusCode() != 200) {
                notifyClient("Clere could not authorize your reporter (" + consent.statusCode() + ")."); return;
            }
            var approved = new HashSet<String>();
            for (var entry : JsonParser.parseString(consent.body()).getAsJsonObject().getAsJsonArray("approved_players"))
                approved.add(entry.getAsString().toLowerCase(Locale.ROOT));
            var participants = new JsonArray();
            raid.names().stream().filter(n -> approved.contains(n.toLowerCase(Locale.ROOT))).forEach(participants::add);
            var body = new JsonObject();
            body.addProperty("report_id", UUID.randomUUID().toString());
            body.addProperty("raid_type", raid.raid());
            body.add("players", participants);
            body.addProperty("party_size", raid.partySize());
            body.addProperty("aspects", raid.aspects());
            body.addProperty("emeralds", raid.emeralds());
            body.addProperty("guild_xp", raid.guildXp());
            body.addProperty("seasonal_rating", raid.seasonalRating());
            var req = request("/api/raids", token).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body.toString())).build();
            HttpResponse<String> answer;
            try { answer = http.send(req, HttpResponse.BodyHandlers.ofString()); }
            catch (IOException transientError) { answer = http.send(req, HttpResponse.BodyHandlers.ofString()); }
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

    private HttpRequest.Builder request(String route, String token) {
        return HttpRequest.newBuilder(URI.create(SITE + route)).timeout(Duration.ofSeconds(12))
            .header("Authorization", "Bearer " + token).header("User-Agent", "Clere/0.3.1 Minecraft/1.21.11");
    }

    private void notifyClient(String note) {
        LOG.log(System.Logger.Level.INFO, note);
        var client = class_310.method_1551();
        client.execute(() -> {
            if (client.field_1724 != null) client.field_1724.method_7353(class_2561.method_43470("[Clere] " + note), false);
        });
    }
}
