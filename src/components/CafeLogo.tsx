import React, { useId } from 'react';

interface CafeLogoProps {
  className?: string;
  height?: number;
}

export const CafeLogo: React.FC<CafeLogoProps> = ({
  className,
  height = 44,
}) => {
  const uid = useId().replace(/:/g, '');
  const cafeGradId = `cafeTextGrad-${uid}`;
  const oneGradId = `oneFrameGrad-${uid}`;
  const bGradId = `bGrad-${uid}`;
  const steamGradId = `steamGrad-${uid}`;
  const cupGradId = `cupBrownGrad-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 380 225"
      fill="none"
      role="img"
      aria-label="Café 1B Logo"
      className={className}
      style={{ height, width: 'auto', display: 'block', flexShrink: 0 }}
    >
      <defs>
        <linearGradient id={cafeGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#cc563a" />
          <stop offset="55%" stopColor="#9b2f24" />
          <stop offset="100%" stopColor="#581813" />
        </linearGradient>
        <linearGradient id={oneGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f7853b" />
          <stop offset="100%" stopColor="#e44a34" />
        </linearGradient>
        <linearGradient id={bGradId} x1="0%" y1="0%" x2="100%" y2="85%">
          <stop offset="0%" stopColor="#ef5335" />
          <stop offset="55%" stopColor="#f78a2c" />
          <stop offset="100%" stopColor="#e64b34" />
        </linearGradient>
        <linearGradient id={steamGradId} x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#5b3123" />
          <stop offset="100%" stopColor="#8b5544" />
        </linearGradient>
        <linearGradient id={cupGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7c4736" />
          <stop offset="100%" stopColor="#48251a" />
        </linearGradient>
      </defs>

      {/* Big Stylized "B" */}
      <path
        d="M 244 22 L 318 22 C 353 22 369 42 367 69 C 365 88 352 99 337 105 C 358 111 371 127 369 152 C 366 183 344 198 306 198 L 242 198 Z"
        fill={`url(#${bGradId})`}
      />
      <path
        d="M 268 40 L 314 40 C 334 40 343 50 342 65 C 341 80 330 89 312 89 L 270 89 C 286 80 294 71 294 64 C 294 55 284 47 268 40 Z"
        fill="#ffffff"
      />
      <path
        d="M 268 113 L 314 113 C 336 113 346 125 345 145 C 344 165 331 177 309 177 L 266 177 C 285 167 294 156 294 144 C 294 132 284 122 268 113 Z"
        fill="#ffffff"
      />

      {/* Outer Orange-Red Frame behind "1" */}
      <path
        d="M 200 26 L 266 12 L 266 185 L 194 202 L 200 78 L 178 58 Z"
        fill={`url(#${oneGradId})`}
      />
      {/* Crisp White "1" Foreground */}
      <path
        d="M 216 34 L 256 21 L 256 174 L 213 184 L 215 69 L 198 55 Z"
        fill="#ffffff"
      />

      {/* Rising Coffee Steam Wisps */}
      <path
        d="M 88 92 C 74 73 88 56 107 43 C 120 34 123 22 112 10 C 118 23 111 32 96 42 C 77 54 64 73 81 94 Z"
        fill={`url(#${steamGradId})`}
      />
      <path
        d="M 97 93 C 89 76 104 63 121 51 C 135 41 137 28 128 15 C 132 28 125 38 110 48 C 94 59 81 75 92 94 Z"
        fill={`url(#${steamGradId})`}
        opacity="0.92"
      />
      <path
        d="M 108 92 C 108 79 121 70 132 61 C 140 54 143 44 137 34 C 139 43 133 51 123 59 C 111 68 100 78 103 93 Z"
        fill={`url(#${steamGradId})`}
        opacity="0.82"
      />

      {/* "Café" Wordmark */}
      <g fill={`url(#${cafeGradId})`}>
        <path d="M 30 96 C 30 82 39 74 53 74 C 66 74 73 81 73 94 L 73 102 L 61 102 L 61 94 C 61 87 58 83 52 83 C 46 83 43 87 43 96 L 43 128 C 43 136 46 140 52 140 C 58 140 61 137 61 128 L 61 119 L 73 119 L 73 128 C 73 142 66 149 53 149 C 39 149 30 141 30 127 Z" />
        <path d="M 79 106 C 79 97 85 92 96 92 C 106 92 112 97 112 107 L 112 148 L 101 148 L 101 143 C 98 147 94 149 88 149 C 80 149 76 144 76 135 C 76 123 84 118 101 115 L 101 106 C 101 102 99 100 95 100 C 91 100 89 102 89 107 Z M 101 123 C 92 125 87 128 87 135 C 87 139 90 141 94 141 C 98 141 101 138 101 133 Z" />
        <path d="M 116 95 L 122 95 L 122 87 C 122 77 128 72 139 72 C 142 72 145 73 147 74 L 145 82 C 143 81 142 81 140 81 C 135 81 134 83 134 87 L 134 95 L 144 95 L 144 103 L 134 103 L 134 148 L 122 148 L 122 103 L 116 103 Z" />
        <path d="M 145 114 C 145 100 152 92 164 92 C 175 92 181 99 181 113 L 181 123 L 157 123 L 157 131 C 157 138 160 141 165 141 C 169 141 172 138 172 132 L 172 130 L 181 130 L 181 133 C 181 143 174 149 164 149 C 151 149 145 141 145 127 Z M 157 115 L 170 115 L 170 110 C 170 103 168 100 164 100 C 159 100 157 103 157 110 Z" />
        <path d="M 159 86 L 173 72 L 179 78 L 164 89 Z" />
      </g>

      {/* Coffee Cup & Saucer */}
      <ellipse
        cx="95"
        cy="199"
        rx="76"
        ry="15"
        fill="#ffffff"
        stroke="#48251a"
        strokeWidth="2.5"
      />
      <path
        d="M 33 199 C 52 209 133 209 155 198 C 133 205 56 205 33 199 Z"
        fill={`url(#${cupGradId})`}
      />
      <path
        d="M 142 161 C 160 159 167 174 159 185 C 153 193 141 193 135 191"
        stroke="#48251a"
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M 142 161 C 158 159 164 173 157 183 C 152 190 142 191 136 189"
        stroke="#ffffff"
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M 52 156 L 143 156 C 143 188 125 203 97 203 C 69 203 52 188 52 156 Z"
        fill="#ffffff"
        stroke="#48251a"
        strokeWidth="2.5"
      />
      <path
        d="M 53 157 L 79 157 C 75 177 81 194 97 201 C 70 201 53 187 53 157 Z"
        fill={`url(#${cupGradId})`}
      />
      <path
        d="M 97 201 C 121 199 138 185 142 157 C 142 186 126 201 97 201 Z"
        fill="#48251a"
      />
      <ellipse cx="97.5" cy="156" rx="45.5" ry="5.5" fill="#48251a" />

      {/* Coffee Beans Cluster */}
      <g fill="#5b4640" opacity="0.9">
        <ellipse cx="312" cy="198" rx="7" ry="4.5" transform="rotate(-22 312 198)" />
        <ellipse cx="327" cy="190" rx="6.5" ry="4" transform="rotate(18 327 190)" />
        <ellipse cx="334" cy="203" rx="7" ry="4.5" transform="rotate(-10 334 203)" />
        <ellipse cx="350" cy="195" rx="6.5" ry="4.2" transform="rotate(32 350 195)" />
        <ellipse cx="356" cy="208" rx="6" ry="3.8" transform="rotate(-28 356 208)" />
        <ellipse cx="340" cy="178" rx="6" ry="3.8" transform="rotate(12 340 178)" />
      </g>
    </svg>
  );
};
