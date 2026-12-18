import { FiArrowRight, FiCalendar, FiGift, FiUsers } from "react-icons/fi";
import { Link } from "react-router-dom";

const offerCards = [
  {
    category: "ORDER TOGETHER",
    title: "Good meals are better shared",
    description: "Build a group cart and let everyone pay for their own dishes or split equally.",
    action: "Start a group order",
    href: "/join-group",
    icon: FiUsers,
    tone: "from-orange-100 via-rose-50 to-white",
    accent: "bg-orange-600",
  },
  {
    category: "PLAN AHEAD",
    title: "Make the week easier",
    description: "Schedule meals from campus messes and tiffin kitchens in one place.",
    action: "Open meal planner",
    href: "/schedule",
    icon: FiCalendar,
    tone: "from-sky-100 via-indigo-50 to-white",
    accent: "bg-indigo-700",
  },
  {
    category: "RETURN & EARN",
    title: "Bring packaging back",
    description: "Return eligible packaging on a later delivery and collect reward points.",
    action: "See your rewards",
    href: "/rewards",
    icon: FiGift,
    tone: "from-emerald-100 via-teal-50 to-white",
    accent: "bg-emerald-700",
  },
];

export function OffersPage() {
  return (
    <main className="min-h-screen bg-[#fffaf4]">
      <section className="relative isolate overflow-hidden bg-slate-950 px-4 py-14 text-white sm:py-20">
        <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-60 [background-image:radial-gradient(circle_at_15%_20%,rgba(249,115,22,0.65),transparent_35%),radial-gradient(circle_at_85%_80%,rgba(20,184,166,0.4),transparent_32%)]" />
        <div className="mx-auto max-w-6xl">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-orange-300">Food for Thought benefits</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-black tracking-tight sm:text-6xl">
            More ways to make mealtime work for you.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">
            Explore useful campus food features, from shared orders to meal planning and packaging returns.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-bold text-orange-700">Made for campus routines</p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
              Explore your meal benefits
            </h2>
          </div>
          <Link className="inline-flex min-h-11 items-center gap-2 self-start font-bold text-slate-700 transition hover:text-orange-700 sm:self-auto" to="/">
            Browse kitchens <FiArrowRight aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-7 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {offerCards.map((offer) => {
            const Icon = offer.icon;
            return (
              <article
                className={`group relative isolate flex min-h-72 flex-col overflow-hidden rounded-3xl border border-white bg-gradient-to-br ${offer.tone} p-6 shadow-[0_12px_35px_rgba(15,23,42,0.08)] transition duration-200 hover:-translate-y-1 hover:shadow-[0_20px_45px_rgba(15,23,42,0.14)]`}
                key={offer.category}
              >
                <div aria-hidden="true" className="absolute -right-10 -top-10 -z-10 h-40 w-40 rounded-full border-[22px] border-white/60 transition-transform duration-300 group-hover:scale-110" />
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl text-xl text-white ${offer.accent}`}>
                  <Icon aria-hidden="true" />
                </span>
                <p className="mt-6 text-xs font-extrabold tracking-[0.18em] text-slate-500">{offer.category}</p>
                <h3 className="mt-2 text-2xl font-extrabold leading-tight text-slate-950">{offer.title}</h3>
                <p className="mt-3 flex-1 leading-6 text-slate-600">{offer.description}</p>
                <Link
                  className="mt-6 inline-flex min-h-11 items-center justify-between gap-3 self-start rounded-xl bg-white px-4 font-bold text-slate-900 shadow-sm transition hover:bg-slate-950 hover:text-white"
                  to={offer.href}
                >
                  {offer.action} <FiArrowRight aria-hidden="true" />
                </Link>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
