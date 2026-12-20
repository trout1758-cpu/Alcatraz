// Tests for the Android app's web server and phone relay, on a normal JVM.
// Run from anywhere:  android/test/run.sh

import com.alcatraz.tablet.GameServer;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URL;
import java.net.http.HttpClient;
import java.net.http.WebSocket;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.List;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.CopyOnWriteArrayList;

public class ServerTest {
    static int pass = 0, fail = 0;

    interface Body { void run() throws Exception; }

    static void test(String name, Body b) {
        try {
            b.run();
            pass++;
            System.out.println("  ok  " + name);
        } catch (Throwable t) {
            fail++;
            System.out.println("FAIL  " + name + "\n      " + t);
        }
    }

    static void check(boolean c, String m) { if (!c) throw new AssertionError(m); }

    /** The game folder on disk, standing in for the app's assets. */
    static final class DirFiles implements GameServer.Files {
        final File root;
        DirFiles(File root) { this.root = root; }
        public byte[] read(String path) {
            File f = new File(root, path);
            try { return f.isFile() ? Files.readAllBytes(f.toPath()) : null; } catch (Exception e) { return null; }
        }
        public boolean isDir(String path) { return new File(root, path).isDirectory(); }
    }

    static Object[] get(int port, String path) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL("http://127.0.0.1:" + port + path).openConnection(java.net.Proxy.NO_PROXY);
        c.setInstanceFollowRedirects(false);
        int code = c.getResponseCode();
        byte[] body = code < 400 ? c.getInputStream().readAllBytes() : new byte[0];
        return new Object[] { code, new String(body, StandardCharsets.UTF_8), c.getHeaderField("Content-Type"), c.getHeaderField("Location") };
    }

    /** Collects what a WebSocket receives. */
    static final class Rx implements WebSocket.Listener {
        final List<Object> got = new CopyOnWriteArrayList<>();
        private final ByteArrayOutputStream bin = new ByteArrayOutputStream();
        private final StringBuilder txt = new StringBuilder();

        public CompletionStage<?> onText(WebSocket ws, CharSequence data, boolean last) {
            txt.append(data);
            if (last) { got.add(txt.toString()); txt.setLength(0); }
            ws.request(1);
            return null;
        }

        public CompletionStage<?> onBinary(WebSocket ws, ByteBuffer data, boolean last) {
            byte[] b = new byte[data.remaining()];
            data.get(b);
            bin.write(b, 0, b.length);
            if (last) { got.add(bin.toByteArray()); bin.reset(); }
            ws.request(1);
            return null;
        }
    }

    public static void main(String[] args) throws Exception {
        File root = new File(args.length > 0 ? args[0] : ".");
        File game = new File(root, "../game").getCanonicalFile();

        GameServer server = new GameServer(new DirFiles(game), null, null);
        int port = server.start(18180, 18190);

        test("server: serves the TV page and the phone page", () -> {
            Object[] r = get(port, "/");
            check((int) r[0] == 200, "status " + r[0]);
            check(((String) r[1]).contains("<title>Alcatraz</title>"), "TV page");
            check(((String) get(port, "/pad/")[1]).contains("pad.js"), "phone page");
        });

        test("server: types, folders, fonts, missing files, no escaping", () -> {
            Object[] r = get(port, "/pad");
            check((int) r[0] == 301 && "/pad/".equals(r[3]), "/pad redirects to /pad/");
            check(((String) get(port, "/js/rules.js")[2]).startsWith("text/javascript"), "js type");
            check(((String) get(port, "/css/tv.css")[2]).startsWith("text/css"), "css type");
            check("font/woff2".equals(get(port, "/fonts/rubik-400.woff2")[2]), "font type");
            check((int) get(port, "/nope.js")[0] == 404, "404");
            check((int) get(port, "/js/../../android/test/ServerTest.java")[0] == 403, "no ..");
        });

        test("relay: messages go between the TV and a phone, big ones too", () -> {
            HttpClient http = HttpClient.newBuilder().proxy(HttpClient.Builder.NO_PROXY).build();
            Rx g = new Rx(), p = new Rx();
            WebSocket gs = http.newWebSocketBuilder().buildAsync(URI.create("ws://127.0.0.1:" + port + "/ws?role=game"), g).get();
            Thread.sleep(150);
            WebSocket ps = http.newWebSocketBuilder().buildAsync(URI.create("ws://127.0.0.1:" + port + "/ws?id=abc&name=Sam%20%22x%22"), p).get();
            Thread.sleep(250);
            check(g.got.size() >= 2, "hello + join: " + g.got);
            check(((String) g.got.get(0)).startsWith("{\"t\":\"hello\""), "hello first: " + g.got.get(0));
            String join = (String) g.got.get(1);
            check(join.contains("\"t\":\"join\"") && join.contains("\"id\":\"abc\"") && join.contains("Sam \\\"x\\\""), "join: " + join);
            int num = Integer.parseInt(join.replaceAll(".*\"pad\":(\\d+).*", "$1"));
            byte[] json = "{\"t\":\"hb\"}".getBytes(StandardCharsets.UTF_8);
            ps.sendBinary(ByteBuffer.wrap(json), true).get();
            // a full game state for a phone is a few KB; send a 30 KB one to be sure
            byte[] big = new byte[30000];
            big[0] = (byte) num;
            gs.sendBinary(ByteBuffer.wrap(big), true).get();
            Thread.sleep(300);
            byte[] fromPad = (byte[]) g.got.stream().filter((o) -> o instanceof byte[]).findFirst().orElse(null);
            check(fromPad != null && fromPad.length == json.length + 1 && fromPad[0] == num, "phone -> TV");
            check(p.got.size() >= 1 && ((byte[]) p.got.get(0)).length == 29999, "TV -> phone: " + p.got.size());
            ps.sendClose(WebSocket.NORMAL_CLOSURE, "").get();
            Thread.sleep(300);
            check(g.got.stream().anyMatch((o) -> o instanceof String && ((String) o).contains("\"t\":\"leave\"")), "leave");
            gs.sendClose(WebSocket.NORMAL_CLOSURE, "").get();
        });

        server.stop();
        System.out.println(pass + " passed, " + fail + " failed");
        if (fail > 0) System.exit(1);
    }
}
