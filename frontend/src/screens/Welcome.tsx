// The first page visitors see. EDIT the headline, text and buttons here.
import { Button, Chip, Mark } from "../components/ui";
import { Screen } from "../types";

export function Welcome({ go }: { go: (s: Screen) => void }) {
  return (
    <main className="welcome">
      <nav className="landing-nav"><div className="brand"><Mark small /><strong>Tindahan Control</strong></div><button className="text-btn" onClick={() => go("public")}>Search products</button></nav>
      <section className="welcome-grid">
        <div className="hero">
          <Chip tone="blue">For small retailers and their customers</Chip>
          <h1>Prices and stock, under control.</h1>
          <p className="hero-copy">One shared product list, store prices checked against other stores, stock records you can trust, and a way for customers to report price concerns.</p>
          <div className="hero-actions">
            <Button onClick={() => go("signin")}>Sign in <span>→</span></Button>
            <Button variant="secondary" onClick={() => go("register")}>Register my store</Button><Button variant="secondary" onClick={() => go("registerCustomer")}>Create a customer account</Button>
            <Button variant="ghost" onClick={() => go("public")}>Search products <small>No account needed</small></Button>
          </div>
          <p className="trust-line">Administrator · Store Owner · Customer</p>
        </div>
        <div className="hero-visual">
          <div className="mini-window">
            <div className="mini-bar"><span /><span /><span /></div>
            <p className="eyebrow">TODAY AT A GLANCE</p>
            <div className="mini-kpis"><div><b>₱8,420</b><small>Recorded sales</small></div><div><b>4</b><small>Low stock</small></div></div>
            <div className="mini-chart"><i /><i /><i /><i /><i /><i /><i /></div>
            <div className="mini-alert"><span>!</span><div><b>1 price needs review</b><small>Waiting for an explanation</small></div></div>
          </div>
          <div className="floating-card"><Chip tone="green">Available</Chip><b>Mega Sardines</b><span>₱25.00</span></div>
        </div>
      </section>
      <footer className="landing-footer"><span>SME: MIS with Price and Stock Control</span><span>Made for Philippine retailers of every size</span></footer>
    </main>
  );
}
