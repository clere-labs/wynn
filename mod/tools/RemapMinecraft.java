import java.io.*;
import java.nio.file.*;
import java.util.zip.*;
import net.fabricmc.loader.impl.lib.mappingio.MappingReader;
import net.fabricmc.loader.impl.lib.mappingio.tree.MemoryMappingTree;
import net.fabricmc.loader.impl.lib.tinyremapper.*;

/** Offline build helper. Uses the Fabric Loader already installed by the launcher. */
public class RemapMinecraft {
    public static void main(String[] args) throws Exception {
        var tree = new MemoryMappingTree();
        try (var zip = new ZipFile(args[1]); var in = new InputStreamReader(zip.getInputStream(zip.getEntry("mappings/mappings.tiny")))) {
            MappingReader.read(in, tree);
        }
        var remapper = TinyRemapper.newRemapper((level, msg) -> System.out.println(level + ": " + msg))
            .withMappings(TinyUtils.createMappingProvider(tree, "official", "intermediary")).build();
        try (var out = new ZipOutputStream(Files.newOutputStream(Path.of(args[2])))) {
            var tag = remapper.createInputTag();
            remapper.readInputsAsync(tag, Path.of(args[0])).join();
            remapper.apply((name, bytes) -> {
                synchronized (out) {
                    try { out.putNextEntry(new ZipEntry(name + ".class")); out.write(bytes); out.closeEntry(); }
                    catch (IOException e) { throw new UncheckedIOException(e); }
                }
            }, tag);
        } finally { remapper.finish(); }
    }
}
