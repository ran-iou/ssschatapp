package com.example.ssschat;

import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.recyclerview.widget.RecyclerView;

import java.util.ArrayList;
import java.util.List;

public class MessageAdapter extends RecyclerView.Adapter<RecyclerView.ViewHolder> {

    private final List<ChatMessage> items = new ArrayList<>();

    public void setItems(List<ChatMessage> next) {
        items.clear();
        items.addAll(next);
        notifyDataSetChanged();
    }

    public void add(ChatMessage message) {
        items.add(message);
        notifyItemInserted(items.size() - 1);
    }

    public int size() {
        return items.size();
    }

    public ChatMessage itemAt(int position) {
        if (position < 0 || position >= items.size()) return null;
        return items.get(position);
    }

    @Override
    public int getItemViewType(int position) {
        return items.get(position).type;
    }

    @Override
    public int getItemCount() {
        return items.size();
    }

    @NonNull
    @Override
    public RecyclerView.ViewHolder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
        LayoutInflater inflater = LayoutInflater.from(parent.getContext());
        if (viewType == ChatMessage.TYPE_SENT) {
            View v = inflater.inflate(R.layout.item_message_sent, parent, false);
            return new SentHolder(v);
        }
        if (viewType == ChatMessage.TYPE_SYSTEM) {
            View v = inflater.inflate(R.layout.item_message_system, parent, false);
            return new SystemHolder(v);
        }
        View v = inflater.inflate(R.layout.item_message_received, parent, false);
        return new ReceivedHolder(v);
    }

    @Override
    public void onBindViewHolder(@NonNull RecyclerView.ViewHolder holder, int position) {
        ChatMessage message = items.get(position);
        if (holder instanceof SentHolder) {
            SentHolder h = (SentHolder) holder;
            h.text.setText(message.text);
            h.time.setText(message.time);
        } else if (holder instanceof ReceivedHolder) {
            ReceivedHolder h = (ReceivedHolder) holder;
            h.text.setText(message.text);
            h.time.setText(message.time);
            h.name.setText(message.sender);
            String initial = message.sender.isEmpty()
                    ? "S"
                    : message.sender.substring(0, 1).toUpperCase();
            h.avatar.setText(initial);
        } else if (holder instanceof SystemHolder) {
            ((SystemHolder) holder).text.setText(message.text);
        }
    }

    static class SentHolder extends RecyclerView.ViewHolder {
        final TextView text;
        final TextView time;

        SentHolder(View v) {
            super(v);
            text = v.findViewById(R.id.tvText);
            time = v.findViewById(R.id.tvTime);
        }
    }

    static class ReceivedHolder extends RecyclerView.ViewHolder {
        final TextView text;
        final TextView time;
        final TextView name;
        final TextView avatar;

        ReceivedHolder(View v) {
            super(v);
            text = v.findViewById(R.id.tvText);
            time = v.findViewById(R.id.tvTime);
            name = v.findViewById(R.id.tvName);
            avatar = v.findViewById(R.id.tvAvatar);
        }
    }

    static class SystemHolder extends RecyclerView.ViewHolder {
        final TextView text;

        SystemHolder(View v) {
            super(v);
            text = v.findViewById(R.id.tvSystem);
        }
    }
}
