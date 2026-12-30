import ChatContainer from "../components/Chat/ChatContainer";
import { socket } from "../configs/SocketProvider";

const Chat = () => {
  return (
    <div className="flex h-full min-h-0">
      <ChatContainer socket={socket} />
    </div>
  );
};

export default Chat;
