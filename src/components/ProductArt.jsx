import React from 'react';

export default function ProductArt({ type, hue = 0 }) {
  // Las variables de tus gradientes definidos en el HTML principal
  const fillGd = "url(#gd)";
  const strokeG = "url(#g)";
  const fillG = "url(#g)";

  const shapes = {
    pods: (
      <>
        <rect x="50" y="98" width="24" height="72" rx="12" fill={fillGd} stroke={strokeG} strokeWidth="3" />
        <circle cx="62" cy="74" r="30" fill={fillGd} stroke={strokeG} strokeWidth="3" />
        <circle cx="62" cy="74" r="8" fill={fillG} opacity=".55" />
        <rect x="126" y="98" width="24" height="72" rx="12" fill={fillGd} stroke={strokeG} strokeWidth="3" />
        <circle cx="138" cy="74" r="30" fill={fillGd} stroke={strokeG} strokeWidth="3" />
        <circle cx="138" cy="74" r="8" fill={fillG} opacity=".55" />
      </>
    ),
    case: (
      <>
        <rect x="42" y="62" width="116" height="88" rx="34" fill={fillGd} stroke={strokeG} strokeWidth="3" />
        <path d="M44 102h112" stroke={strokeG} strokeWidth="3" />
        <circle cx="100" cy="126" r="5" fill={fillG} />
      </>
    ),
    head: (
      <>
        <rect x="62" y="46" width="76" height="82" rx="16" fill={fillGd} stroke={strokeG} strokeWidth="3" />
        <rect x="84" y="128" width="9" height="26" rx="3" fill={fillG} />
        <rect x="107" y="128" width="9" height="26" rx="3" fill={fillG} />
        <rect x="86" y="64" width="28" height="12" rx="6" fill="#06101c" stroke={strokeG} strokeWidth="2" />
      </>
    ),
    watch: (
      <>
        <rect x="76" y="14" width="48" height="172" rx="18" fill={fillGd} stroke="#1f2b4a" strokeWidth="3" />
        <rect x="56" y="58" width="88" height="88" rx="26" fill={fillGd} stroke={strokeG} strokeWidth="3" />
        <rect x="65" y="67" width="70" height="70" rx="19" fill="#050912" />
        <path d="M100 82v20l14 9" stroke={strokeG} strokeWidth="4" fill="none" strokeLinecap="round" />
        <rect x="144" y="86" width="7" height="22" rx="3" fill={fillG} />
      </>
    ),
    speaker: (
      <>
        <rect x="58" y="34" width="84" height="132" rx="30" fill={fillGd} stroke={strokeG} strokeWidth="3" />
        <circle cx="100" cy="82" r="24" fill="#050912" stroke={strokeG} strokeWidth="3" />
        <circle cx="100" cy="82" r="8" fill={fillG} opacity=".6" />
        <circle cx="100" cy="132" r="17" fill="#050912" stroke={strokeG} strokeWidth="3" />
      </>
    )
  };

  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 200 200" style={{ filter: `hue-rotate(${hue}deg)` }}>
      {shapes[type] || shapes.case}
    </svg>
  );
}