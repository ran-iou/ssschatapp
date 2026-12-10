package com.example.ssschat;

import android.os.Handler;
import android.os.Looper;
import android.text.TextUtils;

import org.json.JSONObject;

import java.util.concurrent.TimeUnit;

import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.WebSocket;
import okhttp3.WebSocketListener;

public class SssClient {

    public interface Listener {
        void onOpen();

        void onMessage(ChatMessage message);

        void onClosed(String reason);

        void onFailure(String reason);
    }

    private final Handler main = new Handler(Looper.getMainLooper());
    private OkHttpClient http;
    private WebSocket socket;
    private Listener listener;
    private boolean connected;

    public boolean isConnected() {
        return connected;
    }

    public void connect(String url, Listener next) {
        close();
        listener = next;
        connected = false;

        if (TextUtils.isEmpty(url)) return;

        http = new OkHttpClient.Builder()
                .connectTimeout(4, TimeUnit.SECONDS)
                .readTimeout(0, TimeUnit.MILLISECONDS)
                .build();

        Request request;
        try {
            request = new Request.Builder().url(url).build();
        } catch (Exception e) {
            notifyFailure("Invalid server address");
            return;
        }

        socket = http.newWebSocket(request, new WebSocketListener() {
            @Override
            public void onOpen(WebSocket webSocket, Response response) {
                connected = true;
                main.post(() -> {
                    if (listener != null) listener.onOpen();
                });
            }

            @Override
            public void onMessage(WebSocket webSocket, String text) {
                ChatMessage message = parse(text);
                if (message == null) return;
                main.post(() -> {
                    if (listener != null) listener.onMessage(message);
                });
            }

            @Override
            public void onClosed(WebSocket webSocket, int code, String reason) {
                connected = false;
                main.post(() -> {
                    if (listener != null) listener.onClosed(reason);
                });
            }

            @Override
            public void onFailure(WebSocket webSocket, Throwable t, Response response) {
                connected = false;
                String reason = t == null || t.getMessage() == null
                        ? "Server unavailable"
                        : t.getMessage();
                notifyFailure(reason);
            }
        });
    }

    public boolean send(String text, String user, String time) {
        if (!connected || socket == null) return false;
        try {
            JSONObject payload = new JSONObject();
            payload.put("type", "message");
            payload.put("user", user);
            payload.put("text", text);
            payload.put("time", time);
            return socket.send(payload.toString());
        } catch (Exception e) {
            return false;
        }
    }

    public void close() {
        connected = false;
        if (socket != null) {
            try {
                socket.close(1000, "client closed");
            } catch (Exception ignored) {
            }
            socket = null;
        }
    }

    private ChatMessage parse(String raw) {
        if (TextUtils.isEmpty(raw)) return null;
        String body = raw.trim();
        if (body.startsWith("{")) {
            try {
                JSONObject o = new JSONObject(body);
                String user = o.optString("user", o.optString("sender", "SSS"));
                String text = o.optString("text", o.optString("message", ""));
                String time = o.optString("time", o.optString("timestamp", ""));
                if (text.isEmpty()) return null;
                if ("You".equalsIgnoreCase(user)) return null; // ignore our own echo
                return ChatMessage.received(user, text, time);
            } catch (Exception ignored) {
            }
        }
        return ChatMessage.received("SSS", body, "");
    }

    private void notifyFailure(String reason) {
        main.post(() -> {
            if (listener != null) listener.onFailure(reason);
        });
    }
}
