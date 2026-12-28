import org.clere.raid.Announcement;
import java.util.Map;

public class AnnouncementTest {
    private static void check(boolean ok, String message) {
        if (!ok) throw new AssertionError(message);
    }
    public static void main(String[] args) {
        String message = "Alpha_1, Beta_2, Gamma_3 and Delta_4 finished The Nameless Anomaly and claimed 4x Aspects, 12,000x Emeralds, +2.5m Guild Experience, +10 Seasonal Rating";
        var raid = Announcement.read(message, Map.of()).orElseThrow();
        check(raid.partySize()==4 && raid.names().size()==4, "four names");
        check(raid.guildXp()==2500000 && raid.emeralds()==12000 && raid.seasonalRating()==10 && raid.aspects()==4,"rewards");
        check(Announcement.read("§a"+message,Map.of()).isPresent(),"formatting");
        check(Announcement.read(message.replace("Alpha_1","Alias Name"),Map.of("Alias Name","Alpha_1")).isPresent(),"resolved alias");
        check(Announcement.read(message.replace("Alpha_1","Alias Name"),Map.of()).isEmpty(),"unresolved alias");
        check(Announcement.read("[Guild] Speaker: "+message,Map.of()).isEmpty(),"chat imitation");
        check(Announcement.read("Alpha_1 finished The Nameless Anomaly and claimed 4x Aspects",Map.of()).isEmpty(),"ordinary raid");
        check(Announcement.read(message.replace("Beta_2","Alpha_1"),Map.of()).isEmpty(),"duplicate player");
        check(Announcement.read(message.replace("+10 Seasonal Rating","+10000001 Seasonal Rating"),Map.of()).isEmpty(),"invalid bounds");
        var alliance = Announcement.read("LeafOne finished The Canyon Colossus and claimed +750k Guild Experience", Map.of()).orElseThrow();
        check(alliance.partySize()==1 && alliance.names().equals(java.util.List.of("LeafOne")), "only the visible guild member receives credit");
        System.out.println("10 Clere parser tests passed.");
    }
}
