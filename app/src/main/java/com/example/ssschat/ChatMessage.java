package com.example.ssschat;

import org.json.JSONException;
import org.json.JSONObject;

public class ChatMessage {
    public static final int TYPE_SENT = 0;
    public static final int TYPE_RECEIVED = 1;
    public static final int TYPE_SYSTEM = 2;

    public final int type;
    public final String sender;
    public final String text;
    public final String time;

    public ChatMessage(int type, String sender, String text, String time) {
        this.type = type;
        this.sender = sender == null ? "" : sender;
        this.text = text == null ? "" : text;
        this.time = time == null ? "" : time;
    }

    public static ChatMessage sent(String sender, String text, String time) {
        return new ChatMessage(TYPE_SENT, sender, text, time);
    }

    public static ChatMessage received(String sender, String text, String time) {
        return new ChatMessage(TYPE_RECEIVED, sender, text, time);
    }

    public static ChatMessage system(String text) {
        return new ChatMessage(TYPE_SYSTEM, "SSS", text, "");
    }

    public JSONObject toJson() throws JSONException {
        JSONObject o = new JSONObject();
        o.put("type", type);
        o.put("sender", sender);
        o.put("text", text);
        o.put("time", time);
        return o;
    }

    public static ChatMessage fromJson(JSONObject o) {
        return new ChatMessage(
                o.optInt("type", TYPE_RECEIVED),
                o.optString("sender", "SSS"),
                o.optString("text", ""),
                o.optString("time", "")
        );
    }
}
