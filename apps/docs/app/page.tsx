import { Flight } from "./_landing/flight";
import { Footer } from "./_landing/footer";
import { Install } from "./_landing/install";
import { Nav } from "./_landing/nav";
import { Point } from "./_landing/point";
import { Wheel } from "./_landing/wheel";

export default function Page() {
  return (
    // Nothing on this page may widen it: whatever runs past an edge is clipped here.
    <div className="overflow-x-clip">
      <Nav />
      <main id="main">
        <Flight />
        <Point />
        <Wheel />
        <Install />
      </main>
      <Footer />
    </div>
  );
}
