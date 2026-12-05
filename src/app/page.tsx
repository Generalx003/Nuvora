import { SkylineFreelanceHero, type PartnerLogo } from "@/components/ui/skyline-freelance-hero";
import LandingSections from "@/components/landing/landing-sections";
import { CloudShader } from "@/components/ui/cloud-shader";

/* The marquee lists the indices the app follows, not partners: we have none to claim. */
const INDICES: PartnerLogo[] = [
  { name: "DSEX", style: "bold" },
  { name: "DSES", style: "caps" },
  { name: "DS30", style: "geometric" },
  { name: "CASPI", style: "caps" },
  { name: "CSE30", style: "bold" },
  { name: "CSI", style: "geometric" },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-[#f9f8f8] text-[#171617] antialiased [font-family:'Satoshi',ui-sans-serif,system-ui,sans-serif]">
      <SkylineFreelanceHero
        brandName="Nuvora"
        headlineLine1="Small savings,"
        headlineLine2="real ownership"
        subheadline="Invest from ৳100 in Dhaka-listed stocks, Sukuk and T-bills. Plan for Hajj and Qurbani, purify your dividends, and see every number worked out."
        primaryCtaLabel="Open the demo"
        primaryCtaHref="/dashboard"
        secondaryCtaLabel="See it in action"
        navItems={[
          { label: "Market", href: "#market" },
          { label: "Your money", href: "#money" },
          { label: "Goals", href: "#goals" },
          { label: "Halal", href: "#halal" },
          { label: "Notes", href: "#notes" },
        ]}
        dashboardImageUrl="/landing/dashboard-preview.png"
        dashboardImageAlt="The Nuvora dashboard: portfolio value, dividends, Hajj goal and halal share"
        trustedByText="Indices from the Dhaka and Chittagong stock exchanges"
        partners={INDICES}
        theme="light"
        skyBackground={<CloudShader className="h-full min-h-0" skyTopColor="#6f9fd4" skyBottomColor="#cfdff0" speed={0.8} />}
      />
      <LandingSections />
    </div>
  );
}
