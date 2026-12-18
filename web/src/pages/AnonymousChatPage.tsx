import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, CheckCheck, Lock, MessageCircle, Send } from 'lucide-react';
import { api, ApiError, buildConversationWsUrl } from '../api/client';
import { AppShell } from '../components/layout/AppShell';
import type { ConversationSummary, Counterparty, MaskedMessage, SenderRole } from '../types/api';

/* Chats Directory */
export const ChatsListPage: React.FC = () => {
  const [chats, setChats] = useState<ConversationSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listConversations()
      .then(setChats)
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell title="Anonymous Chats">
      {loading ? (
        <p className="text-sm text-pine-900/60">Loading conversations...</p>
      ) : chats.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-pine-800/25 bg-white p-8 text-center">
          <MessageCircle className="mx-auto h-10 w-10 text-gold-500" />
          <p className="mt-3 font-serif text-lg font-bold">No anonymous chats yet</p>
          <p className="mt-1 text-xs text-pine-900/70">
            Once a group is shuffled, your Secret Santa and Recipient chats appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {chats.map((c) => (
            <Link
              key={c.id}
              to={`/chats/${c.id}`}
              className="flex items-center justify-between rounded-2xl border border-ivory-200 bg-white px-4 py-4 shadow-sm hover:border-gold-500/50"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-pine-900 text-gold-400">
                  {c.counterparty.role === 'SANTA' ? (
                    <Lock className="h-5 w-5" />
                  ) : (
                    <span className="font-serif text-base font-bold">
                      {c.counterparty.display_name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-pine-950">
                      {c.counterparty.display_name}
                    </span>
                    <span className="rounded-full bg-ivory-100 px-2 py-0.5 text-[10px] font-semibold text-pine-800">
                      {c.my_role === 'SANTA' ? 'You are Santa' : 'Your Santa'}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-pine-900/65">
                    {c.group_name} · {c.last_message_preview || 'No messages yet'}
                  </div>
                </div>
              </div>
              {c.unread_count > 0 && (
                <span className="rounded-full bg-crimson-600 px-2.5 py-0.5 text-xs font-bold text-white">
                  {c.unread_count}
                </span>
              )}
            </Link>
          ))}
        </div>
      )}
    </AppShell>
  );
};

/* Screen 13: Real-Time Anonymous Chat */
export const AnonymousChatPage: React.FC = () => {
  const { conversationId = '' } = useParams();
  const [messages, setMessages] = useState<MaskedMessage[]>([]);
  const [counterparty, setCounterparty] = useState<Counterparty | null>(null);
  const [myRole, setMyRole] = useState<SenderRole | null>(null);
  const [draft, setDraft] = useState('');
  const [wsConnected, setWsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    api
      .getMessages(conversationId)
      .then((page) => {
        setMessages(page.messages);
        setCounterparty(page.counterparty);
        setMyRole(page.my_role);
        return api.markConversationRead(conversationId);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Access denied.'));
  }, [conversationId]);

  useEffect(() => {
    const ws = new WebSocket(buildConversationWsUrl(conversationId));
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      ws.send(JSON.stringify({ type: 'message.read' }));
    };

    ws.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data as string);
        if (data.type === 'message.new' && data.message) {
          const incoming = data.message as MaskedMessage;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming],
          );
          if (!incoming.is_mine && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'message.read' }));
          }
        } else if (data.type === 'message.status' && data.status === 'READ') {
          setMessages((prev) =>
            prev.map((m) => (m.is_mine ? { ...m, status: 'READ' } : m)),
          );
        }
      } catch {
        // Ignore malformed frames
      }
    };

    ws.onclose = () => setWsConnected(false);
    return () => ws.close();
  }, [conversationId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft('');

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'message.send', body: text }));
      return;
    }

    try {
      const sent = await api.sendMessage(conversationId, text);
      setMessages((prev) => [...prev, sent]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to send message.');
    }
  };

  return (
    <AppShell title={counterparty ? counterparty.display_name : 'Anonymous Chat'}>
      <div className="flex h-[calc(100vh-12rem)] flex-col overflow-hidden rounded-3xl border border-ivory-200 bg-white shadow-sm md:h-[calc(100vh-9rem)]">
        {/* Privacy Banner */}
        <div className="flex items-center justify-between border-b border-ivory-200 bg-pine-900 px-4 py-3 text-ivory-50">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 text-gold-400" />
            <div>
              <div className="text-sm font-bold">
                {counterparty?.display_name || 'Private Chat'}
              </div>
              <div className="text-[11px] text-ivory-100/75">
                {myRole === 'SANTA'
                  ? 'Your identity is hidden — they only see "Your Secret Santa"'
                  : 'Your Secret Santa is anonymous'}
              </div>
            </div>
          </div>
          <span
            className={`h-2.5 w-2.5 rounded-full ${wsConnected ? 'bg-emerald-400' : 'bg-gold-400'}`}
            title={wsConnected ? 'Live WebSocket connected' : 'Connecting...'}
          />
        </div>

        {error && (
          <div className="m-3 rounded-xl bg-crimson-100 p-3 text-xs text-crimson-700">{error}</div>
        )}

        {/* Messages */}
        <div className="flex-1 space-y-3 overflow-y-auto bg-ivory-50/60 p-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`animate-bubble-in flex flex-col ${m.is_mine ? 'items-end' : 'items-start'}`}
            >
              <span className="mb-1 px-1 text-[10px] font-semibold text-pine-900/55">
                {m.sender_display_name}
              </span>
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                  m.is_mine
                    ? 'rounded-br-sm bg-pine-900 text-ivory-50'
                    : 'rounded-bl-sm border border-ivory-200 bg-white text-pine-950'
                }`}
              >
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <div
                  className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                    m.is_mine ? 'text-ivory-100/65' : 'text-pine-900/50'
                  }`}
                >
                  <span>
                    {new Date(m.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  {m.is_mine &&
                    (m.status === 'READ' ? (
                      <CheckCheck className="h-3.5 w-3.5 text-gold-400" />
                    ) : m.status === 'DELIVERED' ? (
                      <CheckCheck className="h-3.5 w-3.5" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    ))}
                </div>
              </div>
            </div>
          ))}
          <div ref={endRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="flex items-center gap-2 border-t border-ivory-200 bg-white p-3"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write a secret message..."
            className="flex-1 rounded-2xl border border-ivory-200 bg-ivory-50 px-4 py-2.5 text-sm outline-none focus:border-pine-700"
          />
          <button
            type="submit"
            className="flex h-10 w-10 items-center justify-center rounded-2xl bg-crimson-600 text-white shadow hover:bg-crimson-500"
            aria-label="Send message"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </AppShell>
  );
};
