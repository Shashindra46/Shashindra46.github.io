import { AgentCursors } from './components/AgentCursors';
import { AgentDock } from './components/AgentDock';
import { Navbar } from './components/Navbar';
import { AgentProvider } from './context/AgentContext';
import { AboutSection } from './sections/AboutSection';
import { ContactSection } from './sections/ContactSection';
import { HeroSection } from './sections/HeroSection';
import { MarqueeSection } from './sections/MarqueeSection';
import { SelectedWorkSection } from './sections/SelectedWorkSection';
import { TrackRecordSection } from './sections/TrackRecordSection';

export function App() {
  return (
    <AgentProvider>
      <div className="min-h-screen bg-[#000000] text-white relative">
        <Navbar />
        <main>
          <HeroSection />
          <SelectedWorkSection />
          <MarqueeSection />
          <TrackRecordSection />
          <AboutSection />
          <ContactSection />
        </main>
        <AgentCursors />
        <AgentDock />
      </div>
    </AgentProvider>
  );
}

export default App;
