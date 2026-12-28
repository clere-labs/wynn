package org.clere.raid;

import java.text.Normalizer;
import java.util.*;
import java.util.regex.*;

/** Translates a guild reward announcement into a minimal structured event. */
public record Announcement(String raid, List<String> names, int partySize, int aspects,
                           int emeralds, long guildXp, int seasonalRating) {
    private static final String USER = "[A-Za-z0-9_]{3,16}";
    private static final Pattern LINE = Pattern.compile("^(.{1,160}?)\\s+finished\\s+(.{2,80}?)\\s+and\\s+claimed\\s+(.{1,300})$", Pattern.CASE_INSENSITIVE);
    private static final Pattern RAID = Pattern.compile("[A-Za-z0-9][A-Za-z0-9 .:'’-]{1,79}");
    private static final Pattern ASPECT = Pattern.compile("(?i)([0-9,]+)\\s*x\\s+Aspects?\\b");
    private static final Pattern EMERALD = Pattern.compile("(?i)([0-9,]+)\\s*x\\s+Emeralds?\\b");
    private static final Pattern XP = Pattern.compile("(?i)\\+?([0-9,.]+)\\s*([kmb]?)\\s+Guild\\s+Experience\\b");
    private static final Pattern RATING = Pattern.compile("(?i)\\+?([0-9,]+)\\s+Seasonal\\s+Rating\\b");

    public static String clean(String input) {
        return Normalizer.normalize(input, Normalizer.Form.NFKC)
            .replaceAll("(?i)§[0-9a-fk-or]", "")
            .replaceAll("[\\p{Co}\\p{Cf}]", "")
            .replace("\\n", " ").replaceAll("[\\p{Z}\\s]+", " ").trim();
    }

    public static Optional<Announcement> read(String input, Map<String,String> displayToUsername) {
        if (input == null || input.length() > 2000) return Optional.empty();
        var line = LINE.matcher(clean(input));
        if (!line.matches()) return Optional.empty();
        String raid = line.group(2).trim();
        String rewards = line.group(3);
        if (!RAID.matcher(raid).matches()) return Optional.empty();
        // A guild reward is required; generic player messages and ordinary raids are ignored.
        if (!XP.matcher(rewards).find() && !RATING.matcher(rewards).find()) return Optional.empty();
        String[] labels = line.group(1).split("(?i)\\s*,\\s*(?:and\\s+)?|\\s+and\\s+");
        if (labels.length < 1 || labels.length > 4) return Optional.empty();
        var resolved = new LinkedHashSet<String>();
        var known = new HashSet<String>();
        for (String raw : labels) {
            String label = raw.trim();
            if (label.isEmpty()) return Optional.empty();
            String name = displayToUsername.getOrDefault(label, label);
            // Never guess an identity or accept a prefixed ordinary chat message.
            // An alias must resolve via the server's styled component metadata.
            if (!name.matches(USER) || label.contains(":") || label.contains("[") || label.contains("]"))
                return Optional.empty();
            String key = name.toLowerCase(Locale.ROOT);
            if (!known.add(key)) return Optional.empty();
            resolved.add(name);
        }
        try {
            return Optional.of(new Announcement(raid, List.copyOf(resolved), labels.length,
                number(rewards, ASPECT, 1000), number(rewards, EMERALD, 100_000_000),
                xp(rewards), number(rewards, RATING, 10_000_000)));
        } catch (IllegalArgumentException ex) { return Optional.empty(); }
    }

    private static int number(String text, Pattern pat, int max) {
        var m = pat.matcher(text);
        if (!m.find()) return 0;
        int n = Integer.parseInt(m.group(1).replace(",", ""));
        if (n < 0 || n > max) throw new IllegalArgumentException("reward outside bounds");
        return n;
    }

    private static long xp(String text) {
        var m = XP.matcher(text);
        if (!m.find()) return 0;
        double v = Double.parseDouble(m.group(1).replace(",", ""));
        v *= switch (m.group(2).toLowerCase(Locale.ROOT)) {
            case "k" -> 1000; case "m" -> 1000000; case "b" -> 1000000000; default -> 1;
        };
        if (!Double.isFinite(v) || v < 0 || v > 100_000_000_000L) throw new IllegalArgumentException("invalid xp");
        return Math.round(v);
    }
}
