import ChatWindow from '../components/ChatWindow';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import { useChatStore } from '../store/useChatStore';

function HomePage() {
  const selectedUser = useChatStore((state) => state.selectedUser);

  return (
    <div>
      <Navbar />
      <div className="home-container">
        <Sidebar className={selectedUser ? 'hidden' : ''} />
        <ChatWindow />
      </div>
    </div>
  );
}

export default HomePage;
