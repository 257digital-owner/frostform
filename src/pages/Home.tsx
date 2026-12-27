import { Hero, TrustStrip } from './home/Hero';
import { ImageTo3DSection } from './home/ImageTo3D';
import { GameDevSection, PrintingSection } from './home/PrintingGame';
import { CommunitySection, FinalCta, Highlights } from './home/Social';
import { Footer } from '../components/Footer';

export default function Home() {
  return (
    <main id="top" className="home">
      <Hero />
      <TrustStrip />
      <ImageTo3DSection />
      <PrintingSection />
      <GameDevSection />
      <Highlights />
      <CommunitySection />
      <FinalCta />
      <Footer />
    </main>
  );
}
