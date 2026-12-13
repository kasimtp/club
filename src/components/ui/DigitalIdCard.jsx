import React from 'react';
import { FiPrinter } from 'react-icons/fi';
import { QRCodeSVG } from 'qrcode.react';
import clubLogo from '../../assets/club-logo.png';
import { buildFullName } from '../../utils/membershipId';

const REG_NO = '879/2000';
const NYKM_NO = '20222';
const INSTAGRAM = '@universalvellur';
const PLACEHOLDER = '—';

// All sizes use container-width units (cqw) so both faces scale identically at any width.
const cq = (n) => `${n}cqw`;
const ASPECT = '1.59 / 1';
const RADIUS = 5.5;

const GOLD_TEXT = 'linear-gradient(180deg, #FBE9A0 0%, #E2B94A 55%, #C08F25 100%)';

// ---- Front: thin gold line-art swooshes (viewBox matches front reference, 687 x 432) ----
const lines = (n) => Array.from({ length: n }, (_, i) => i);

function FrontArt() {
  return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 687 432" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="uasc-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F6DD8A" />
          <stop offset="0.55" stopColor="#D6A63A" />
          <stop offset="1" stopColor="#9A6C16" />
        </linearGradient>
      </defs>
      {/* large left bundle: falls from the top edge and sweeps right across the lower half */}
      <g fill="none" stroke="url(#uasc-gold)" strokeWidth="1.1" opacity="0.85">
        {lines(26).map((i) => (
          <path
            key={`l${i}`}
            d={`M${18 + i * 4.2},0 C${150 + i * 3},80 ${-30 + i * 6},210 ${70 + i * 5},300 S${280 + i * 2},${392 - i * 1.5} ${450 + i * 1.5},${335 + i * 0.8}`}
          />
        ))}
      </g>
      {/* soft bottom-right bundle */}
      <g fill="none" stroke="url(#uasc-gold)" strokeWidth="1.1" opacity="0.8">
        {lines(14).map((i) => (
          <path key={`r${i}`} d={`M${250 + i * 3},432 C${330 + i * 3},${392 - i * 1.2} ${470 + i * 2},${380 + i * 2} ${600 + i * 2},432`} />
        ))}
        {lines(9).map((i) => (
          <path key={`e${i}`} d={`M${440 + i * 3},340 C${520 + i * 3},${340 + i * 3} ${570 + i * 4},${380 + i * 3} ${600 + i * 5},432`} />
        ))}
      </g>
    </svg>
  );
}

function Face({ children, background, label }) {
  return (
    <div
      data-card={label}
      className="id-card-face relative w-full overflow-hidden select-none"
      style={{
        aspectRatio: ASPECT,
        containerType: 'inline-size',
        borderRadius: cq(RADIUS),
        background,
        color: '#fff',
        boxShadow: '0 14px 30px -14px rgba(8,14,45,0.6)',
        fontFamily: "'Poppins', 'Montserrat', 'Segoe UI', system-ui, sans-serif",
      }}
    >
      {children}
    </div>
  );
}

function BackRow({ label, value }) {
  return (
    <div className="flex items-center" style={{ height: '14.3%' }}>
      <span style={{ width: cq(22.5), fontSize: cq(2.5), color: '#DDE1F2' }} className="shrink-0 whitespace-nowrap">
        {label}
      </span>
      <span style={{ width: cq(2.5), fontSize: cq(2.5) }} className="shrink-0">:</span>
      <span
        title={value}
        style={{ fontSize: cq(2.55), maxWidth: cq(32) }}
        className="font-bold min-w-0 whitespace-nowrap overflow-hidden text-ellipsis"
      >
        {value}
      </span>
    </div>
  );
}

const fmtDate = (v) => {
  if (!v) return '';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const yearOf = (v) => {
  if (!v) return NaN;
  const d = new Date(v);
  return d.getFullYear();
};

export default function DigitalIdCard({ member }) {
  if (!member) return null;

  const membershipId = member.membershipId || member.membershipNumber || '';
  const name = (buildFullName(member) || '').trim();
  const photo = member.photoURL || member.profilePhoto || '';
  const bloodGroup = member.bloodGroup || '';
  const dob = member.dateOfBirth || member.dob || '';
  const phone = member.phone || member.mobile || '';
  const address = member.address || '';

  // "2027-28" style membership year: start = joining year, end = expiry year (or start + 1)
  const startYear = [member.joiningDate, member.approvedAt, member.createdAt, member.appliedAt, member.expiryDate]
    .map(yearOf)
    .find((y) => !Number.isNaN(y));
  const expiryYear = yearOf(member.expiryDate);
  const endYear = !Number.isNaN(expiryYear) && expiryYear > startYear ? expiryYear : startYear + 1;
  const yearLabel = startYear ? `${startYear}-${String(endYear).slice(-2)}` : PLACEHOLDER;

  const expiryDate = fmtDate(member.expiryDate);
  const isExpired = Boolean(member.expiryDate && new Date(member.expiryDate) < new Date());

  // QR carries the membership ID in a link, resolvable by memberService.lookup(). No ID → no QR.
  const verifyUrl = membershipId
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/membership?verify=${encodeURIComponent(membershipId)}`
    : '';

  return (
    <div className="w-full max-w-md mx-auto space-y-4">
      <div id="digital-id-card-print" className="space-y-4">
        {/* ---------------- FRONT ---------------- */}
        <Face label="front" background="radial-gradient(ellipse at 62% 18%, #1B275C 0%, #0E1740 45%, #090F2E 100%)">
          <FrontArt />

          {/* crest */}
          <img
            src={clubLogo}
            alt="Universal Vellur crest"
            className="absolute object-contain"
            style={{ left: cq(30.5), top: cq(16), width: cq(14.5), height: cq(16.5) }}
          />

          {/* wordmark — SVG textLength keeps the three lines flush like the reference */}
          <svg
            className="absolute"
            style={{ left: cq(46.5), top: cq(10.5), width: cq(38), height: cq(14) }}
            viewBox="0 0 380 140"
            aria-label="Universal Arts and Sports Club Vellur"
          >
            <defs>
              <linearGradient id="uasc-title" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#FBE9A0" />
                <stop offset="0.55" stopColor="#E2B94A" />
                <stop offset="1" stopColor="#C08F25" />
              </linearGradient>
            </defs>
            <text x="0" y="62" textLength="380" lengthAdjust="spacingAndGlyphs" fill="url(#uasc-title)" fontSize="74" fontWeight="600" fontFamily="'Poppins','Montserrat','Segoe UI',sans-serif">
              UNIVERSAL
            </text>
            <text x="0" y="96" textLength="380" lengthAdjust="spacingAndGlyphs" fill="#F2F3FA" fontSize="25" fontWeight="600" fontFamily="'Poppins','Montserrat','Segoe UI',sans-serif">
              ARTS &amp; SPORTS CLUB VELLUR
            </text>
            <text x="30" y="122" textLength="320" lengthAdjust="spacingAndGlyphs" fill="#F2F3FA" fontSize="15" fontWeight="500" fontFamily="'Poppins','Montserrat','Segoe UI',sans-serif">
              REG NO/ {REG_NO} &#160; NYKM : {NYKM_NO}
            </text>
          </svg>

          {/* membership year banner */}
          <div
            className="absolute flex items-center justify-center font-bold   whitespace-nowrap"
            style={{
              left: cq(27.4),
              top: cq(31.1),
              width: cq(36.2),
              height: cq(4.9),
              borderRadius: cq(3),
              background: 'linear-gradient(90deg, #FFF4C4 0%, #F7DE86 55%, #F0C75A 100%)',
              color: '#101A45',
              fontSize: cq(2),
              letterSpacing: '0.05em',
            }}
          >
            CLUB MEMBERSHIP {yearLabel}
          </div>

          {/* name + ID */}
          <div className="absolute min-w-0" style={{ left: cq(28), top: cq(37), width: cq(35) }}>
            <p
              className="font-bold uppercase"
              style={{
                fontSize: cq(4.4),
                lineHeight: 1.08,
                color: '#EEF0FA',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                wordBreak: 'break-word',
              }}
              title={name}
            >
              {name || PLACEHOLDER}
            </p>
            <p className="font-medium whitespace-nowrap overflow-hidden text-ellipsis" style={{ fontSize: cq(2.45), marginTop: cq(1.6), color: '#D3D8EC' }}>
              {membershipId || 'ID PENDING'}
            </p>
          </div>

          {/* photo */}
          <div
            className="absolute overflow-hidden"
            style={{
              left: cq(65),
              top: cq(30.5),
              width: cq(19.2),
              height: cq(22.6),
              borderRadius: cq(3.4),
              background: '#F4F5FA',
              border: `${cq(0.45)} solid #fff`,
            }}
          >
            {photo ? (
              <img src={photo} alt={name || 'Member'} className="w-full h-full object-cover" crossOrigin="anonymous" />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-bold" style={{ fontSize: cq(8), color: '#9AA3C4' }}>
                {(name[0] || PLACEHOLDER).toUpperCase()}
              </div>
            )}
          </div>
        </Face>

        {/* ---------------- BACK ---------------- */}
        <Face label="back" background="linear-gradient(180deg, #0B1333 0%, #0B1333 23.5%, #0A1230 24.5%, #131F4C 82.8%, #1B2859 83%, #1B2859 100%)">
          {/* handle */}
          <p className="absolute font-medium" style={{ right: cq(9), top: cq(7.7), fontSize: cq(2.85), color: '#E6E9F5' }}>
            {INSTAGRAM}
          </p>

          {/* gold divider */}
          <div
            className="absolute inset-x-0"
            style={{
              top: '23.2%',
              height: cq(0.75),
              background: 'linear-gradient(90deg, #7C5A14 0%, #E9C45E 20%, #FBE9A0 50%, #E9C45E 80%, #7C5A14 100%)',
            }}
          />

          {/* details */}
          <div className="absolute" style={{ left: cq(13.3), top: '31%', width: cq(56), height: '48%' }}>
            <BackRow label="Registration no" value={REG_NO} />
            {/* <BackRow label="Id Number" value={membershipId || PLACEHOLDER} /> */}
            <BackRow label="Name" value={name ? name.toUpperCase() : PLACEHOLDER} />
            <BackRow label="DOB" value={dob || PLACEHOLDER} />
            <BackRow label="Address" value={address || PLACEHOLDER} />
            <BackRow label="Blood Group" value={bloodGroup || PLACEHOLDER} />
            <BackRow label="Phone" value={phone || PLACEHOLDER} />
          </div>

          {/* validity (existing expiry logic) */}
          {expiryDate && (
            <p
              className="absolute font-medium"
              style={{ left: cq(13.3), bottom: cq(3.4), fontSize: cq(2), color: isExpired ? '#FF9B9B' : '#AEB6D8' }}
            >
              {isExpired ? `EXPIRED ${expiryDate}` : `Valid thru ${expiryDate}`}
            </p>
          )}

          {/* verification QR */}
          <div
            className="absolute flex items-center justify-center"
            style={{ left: cq(69.5), top: '55.6%', width: cq(19.6), height: cq(19.6), padding: cq(0.8), background: '#fff' }}
          >
            {verifyUrl ? (
              <QRCodeSVG value={verifyUrl} size={256} level="M" fgColor="#000000" bgColor="#ffffff" style={{ width: '100%', height: '100%' }} />
            ) : (
              <span className="font-bold text-center" style={{ fontSize: cq(1.9), color: '#101A45' }}>QR PENDING</span>
            )}
          </div>
        </Face>
      </div>

      <div className="flex items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all"
        >
          <FiPrinter className="text-sm" /> Print / Save ID Card
        </button>
      </div>
    </div>
  );
}
