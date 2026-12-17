import React from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

export default function BrandLogo({ size = 56 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 96 96" fill="none">
      <Defs>
        <LinearGradient id="fmGrad" x1="0" y1="0" x2="96" y2="96" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#7C5CFF" />
          <Stop offset="0.55" stopColor="#3B82F6" />
          <Stop offset="1" stopColor="#22D3EE" />
        </LinearGradient>
      </Defs>
      <Rect x="4" y="4" width="88" height="88" rx="26" fill="url(#fmGrad)" />
      <Rect
        x="8"
        y="8"
        width="80"
        height="80"
        rx="22"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.5"
      />
      <Path
        d="M61 29.5a11.5 11.5 0 0 0-14.4 14.4L29.8 60.7a4.2 4.2 0 1 0 5.9 5.9l16.9-16.8A11.5 11.5 0 0 0 67 35.4l-6.4 6.4-4.2-1.2-1.2-4.2L61 29.5Z"
        fill="#FFFFFF"
      />
      <Circle cx="31" cy="31" r="4.2" fill="#22D3EE" />
      <Path
        d="M31 22.5v3M31 36.5v3M22.5 31h3M36.5 31h3"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </Svg>
  );
}
