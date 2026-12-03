import { useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import { Send, CheckCheck } from 'lucide-react';
import MemberLayout from '../../layouts/MemberLayout';
import api, { getAccessToken } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';

export default function MessagesPage() {
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const socketRef = useRef(null);

  useEffect(() => {
    api.get('/messages/conversations').then((res) => {
      const list = res.data?.data || [];
      setConversations(list);
      if (list[0]) setActiveConv(list[0]);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;
    const baseUrl = import.meta.env.VITE_API_URL
      ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
      : import.meta.env.PROD
      ? undefined
      : 'http://localhost:5000';
    const socket = io(baseUrl, { auth: { token } });
    socketRef.current = socket;

    socket.on('new_message', (msg) => {
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    });

    return () => socket.disconnect();
  }, []);

  useEffect(() => {
    if (!activeConv) return;
    socketRef.current?.emit('join_conversation', activeConv.id);
    api.get(`/messages/${activeConv.id}`).then((res) => setMessages(res.data?.data || []));
  }, [activeConv]);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!text.trim() || !activeConv) return;
    const res = await api.post('/messages', { conversationId: activeConv.id, content: text });
    setMessages((prev) => (prev.some((m) => m.id === res.data.data.id) ? prev : [...prev, res.data.data]));
    setText('');
  };

  return (
    <MemberLayout>
      <div className="space-y-4">
        <h1 className="font-heading text-[28px] font-bold text-violetDeep dark:text-white">
          Messages
        </h1>
        <div className="card-elegant grid md:grid-cols-3 h-[70vh] overflow-hidden">
          <div className="border-r border-lavenderSoft dark:border-white/10 overflow-y-auto divide-y divide-lavenderSoft dark:divide-white/10">
            {conversations.length === 0 ? (
              <p className="p-6 text-[14px] text-textLightSecondary dark:text-textDarkSecondary">
                Only mutually accepted matches can message each other.
              </p>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setActiveConv(c)}
                  className={`w-full p-4 text-left flex items-center justify-between transition ${
                    activeConv?.id === c.id ? 'bg-lavenderSoft/70 dark:bg-white/10' : 'hover:bg-lavenderSoft/30 dark:hover:bg-white/5'
                  }`}
                >
                  <div>
                    <p className="font-semibold text-[15px] text-violetDeep dark:text-white">{c.partner.displayName}</p>
                    <p className="text-[13px] text-textLightSecondary dark:text-textDarkSecondary">{c.partner.matrimonyId}</p>
                  </div>
                  {c.unreadCount > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-goldAccent text-violetDeep text-xs font-bold">
                      {c.unreadCount}
                    </span>
                  )}
                </button>
              ))
            )}
          </div>

          <div className="md:col-span-2 flex flex-col h-full">
            {activeConv ? (
              <>
                <div className="p-4 border-b border-lavenderSoft dark:border-white/10">
                  <p className="font-heading font-bold text-violetDeep dark:text-white">{activeConv.partner.displayName}</p>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-lightBg dark:bg-darkBg">
                  {messages.map((m) => {
                    const isMine = m.senderUserId === user?.id;
                    return (
                      <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-[15px] ${
                            isMine
                              ? 'bg-violetPrimary text-[var(--on-primary)]'
                              : 'bg-white dark:bg-darkCard border border-lavenderSoft dark:border-white/10 text-textLightPrimary dark:text-white'
                          }`}
                        >
                          <p>{m.content}</p>
                          <div className="flex items-center justify-end gap-1 mt-1 text-[11px] opacity-75">
                            <span>{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            {isMine && m.isRead && <CheckCheck className="w-3.5 h-3.5 text-goldAccent" />}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <form onSubmit={sendMessage} className="p-3 border-t border-lavenderSoft dark:border-white/10 flex gap-2">
                  <input
                    className="input-field"
                    placeholder="Type a respectful message..."
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                  />
                  <button type="submit" className="btn-primary px-4">
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-[15px] text-textLightSecondary dark:text-textDarkSecondary">
                Select a conversation to start chatting.
              </div>
            )}
          </div>
        </div>
      </div>
    </MemberLayout>
  );
}
