// About Club Page — who the club is, from its own public pages
import React from 'react';
import { Link } from 'react-router-dom';
import { FiMapPin, FiInstagram, FiFacebook, FiArrowUpRight } from 'react-icons/fi';
import { useClubData } from '../context/ClubDataContext';
import { defaultWings } from '../data/clubData';
import clubLogo from '../assets/club-logo.png';

// Instagram story highlights + recent posts
const MILESTONES = [
  { title: 'Onam 2K20', text: 'Onam celebrations for the village.' },
  { title: 'Environment Day', text: 'Environment Day activities with members.' },
  { title: 'Colouring competition', text: 'A colouring competition for the children of Vellur.' },
  { title: 'AvaaZ', text: 'A club cultural programme.' },
  { title: 'Onam 2K23', text: 'Another year of Onam games and celebrations.' },
  { title: 'Ente Vellur, Sundara Vellur', text: 'Aug 2026 — the clean-up mission begins.' },
  { title: 'State kickboxing gold', text: 'Aug 2026 — Muhammed Danish P.P., 51 kg senior full contact.' },
  { title: 'Universalonam 2K26', text: '30 Aug 2026 — Onam games for adults and kids.' },
  { title: 'Super League Kerala', text: 'Sep 2026 — Abdul Samad P.P. joins Thrissur Magic FC.' },
];

export default function About() {
  const { clubInfo, team } = useClubData();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10 animate-fade-in">

      {/* Header */}
      <div className="glass relative overflow-hidden rounded-[34px] p-8 sm:p-14 text-center">
        <div className="dot-grid absolute inset-0 pointer-events-none" aria-hidden="true" />
        <div className="relative flex flex-col items-center">
          <div className="w-24 h-24 rounded-full bg-white p-2 shadow-[0_14px_30px_-12px_rgba(242,104,58,0.5)] mb-6">
            <img src={clubLogo} alt="Universal Arts & Sports Club emblem" className="w-full h-full object-contain" />
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-subtle">About the club</p>
          <h1 className="font-display text-4xl sm:text-5xl font-medium text-ink tracking-tight mt-2">
            Universal <span className="font-bold">Vellur</span>
          </h1>
          <p className="mt-4 text-base text-ink-muted max-w-xl leading-relaxed">{clubInfo.tagline}</p>
          <p className="mt-2 text-sm text-ink-subtle">{clubInfo.taglineMl}</p>
        </div>
      </div>

      {/* Story */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="glass lg:col-span-7 rounded-[34px] p-8 sm:p-10 space-y-4 text-sm sm:text-base text-ink-muted leading-relaxed">
          <h2 className="font-display text-2xl sm:text-3xl font-medium text-ink">
            Arts, sports and <span className="font-bold">community</span>
          </h2>
          <p>
            Universal Arts &amp; Sports Club is a youth club in Vellur. From its clubhouse, members organise matches,
            Onam celebrations, competitions for children and drives that keep the village clean.
          </p>
          <p>
            The club also cheers on its own — like Abdul Samad P.P., now playing for Thrissur Magic FC in the Super
            League Kerala, and Muhammed Danish P.P., state kickboxing gold medallist in 2026.
          </p>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-5">
          <div className="glass rounded-[34px] p-7 space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-subtle">Find us</p>
            <p className="flex items-center gap-2.5 text-ink font-semibold">
              <FiMapPin className="text-ember" /> {clubInfo.location}
            </p>
            <a href={clubInfo.socials.instagram} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2.5 text-sm text-ink-muted hover:text-ink transition-colors">
              <FiInstagram className="text-ember" /> {clubInfo.socials.instagramHandle} · {clubInfo.instagramFollowers} followers
            </a>
            <a href={clubInfo.socials.facebook} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2.5 text-sm text-ink-muted hover:text-ink transition-colors">
              <FiFacebook className="text-ember" /> Universal Arts &amp; Sports Club Vellur
            </a>
          </div>

          <Link to="/membership" className="glass rounded-[34px] p-7 flex items-center justify-between gap-4 group">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-subtle">Membership</p>
              <p className="font-display text-2xl font-bold text-ink">{clubInfo.membershipFee}</p>
            </div>
            <span className="w-12 h-12 rounded-full bg-white text-ember flex items-center justify-center group-hover:bg-ember group-hover:text-white transition-all">
              <FiArrowUpRight className="text-xl" />
            </span>
          </Link>
        </div>
      </div>

      {/* Executive Committee */}
      {team.length > 0 && (
        <div>
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-subtle">Leadership</p>
              <h2 className="font-display text-3xl font-medium text-ink tracking-tight mt-1.5">
                Executive <span className="font-bold">Committee</span>
              </h2>
            </div>
            <Link to="/team" className="text-xs font-bold text-ember inline-flex items-center gap-1 shrink-0">
              View all <FiArrowUpRight />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
            {team.map((member) => (
              <div key={member.id} className="glass rounded-[30px] p-5 text-center flex flex-col items-center gap-3">
                <div className="w-24 h-24 rounded-2xl overflow-hidden border-4 border-white shadow-md bg-slate-100">
                  <img src={member.image} alt={member.name} className="w-full h-full object-cover" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-ink">{member.name}</h3>
                  <p className="text-xs text-ink-muted mt-0.5">{member.position}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Our Wings */}
      <div className="space-y-8">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-subtle">Club Wings</p>
          <h2 className="font-display text-3xl font-medium text-ink tracking-tight mt-1.5">
            Our <span className="font-bold">Wings</span>
          </h2>
        </div>
        {defaultWings.map((wing) => (
          <section key={wing.id} className="space-y-4 pt-4 border-t border-black/5">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-1">
              <div>
                <h3 className="font-display text-xl sm:text-2xl font-semibold text-ink">{wing.title}</h3>
                <p className="text-sm text-ink-muted max-w-2xl">{wing.description}</p>
              </div>
              <span className="text-xs text-ink-muted font-medium shrink-0">{wing.members.length} Members</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {wing.members.map((m) => (
                <div key={m.name} className="group relative rounded-[30px] overflow-hidden bg-white border border-slate-200/80 shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-300 text-center">
                  <div className={`h-20 bg-gradient-to-br ${wing.gradient}`} />
                  <div className="-mt-12 px-4 pb-5 flex flex-col items-center gap-3">
                    <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-white shadow-lg ring-2 ring-white/60 bg-slate-100 flex items-center justify-center">
                      {m.image ? (
                        <img src={m.image} alt={m.name} className="w-full h-full object-cover object-top group-hover:scale-110 transition-transform duration-500" />
                      ) : (
                        <span className="text-2xl font-extrabold text-slate-400 select-none" aria-label={`${m.name} (photo not available)`}>
                          {m.name.slice(0, 1)}
                        </span>
                      )}
                    </div>
                    <h4 className="font-display text-base font-bold text-ink">{m.name}</h4>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {/* Milestones */}
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-subtle">From our pages</p>
        <h2 className="font-display text-3xl font-medium text-ink tracking-tight mt-1.5 mb-6">
          Moments we're <span className="font-bold">proud of</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {MILESTONES.map((m) => (
            <div key={m.title} className="glass rounded-[26px] p-5 flex items-start gap-3">
              <span className="orb w-4 h-4 mt-1 shrink-0" aria-hidden="true" />
              <div>
                <h3 className="font-display text-base font-semibold text-ink">{m.title}</h3>
                <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">{m.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}
