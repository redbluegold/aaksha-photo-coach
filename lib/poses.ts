export interface PosePreset {
  id: string;
  name: string;
  category: string;
  tip: string;
  /** SVG path commands designed for viewBox="0 0 300 400" */
  paths: string[];
}

export const POSE_PRESETS: PosePreset[] = [
  {
    id: "editorial-portrait",
    name: "Editorial Portrait",
    category: "Portrait",
    tip: "Head-and-shoulders, slight 3/4 turn, push chin slightly forward and down.",
    paths: [
      // Head slightly turned 3/4
      "M 152 88 C 176 88, 190 112, 186 144 C 182 172, 166 188, 146 188 C 126 188, 114 168, 116 140 C 118 110, 130 88, 152 88 Z",
      // Neck & angled 3/4 shoulders
      "M 134 184 L 132 216 C 102 224, 68 244, 58 292 L 52 385",
      "M 164 184 L 170 214 C 204 226, 232 250, 242 296 L 248 385",
      // Collarbone / torso line
      "M 114 236 C 138 248, 168 246, 190 232",
    ],
  },
  {
    id: "cafe-desk-candid",
    name: "Cafe / Desk Candid",
    category: "Lifestyle",
    tip: "Seated torso leaning slightly toward the light source with relaxed hands.",
    paths: [
      // Head leaning slightly forward/right
      "M 162 86 C 184 86, 198 106, 194 134 C 190 160, 174 174, 156 174 C 138 174, 126 156, 128 130 C 130 104, 142 86, 162 86 Z",
      // Leaning torso & shoulders
      "M 144 172 L 138 198 C 106 208, 86 232, 82 268 L 76 330",
      "M 174 172 L 182 196 C 210 208, 224 234, 224 270 L 216 326",
      // Relaxed forearms resting on table/desk
      "M 82 268 L 118 318 L 166 324",
      "M 224 270 L 194 318 L 154 326",
      // Table/desk horizon cue
      "M 36 334 L 264 334",
    ],
  },
  {
    id: "street-full-body",
    name: "Street Full-Body",
    category: "Street",
    tip: "Walking stride with weight on the back leg, aligned on the left/right third.",
    paths: [
      // Head on upper third
      "M 148 48 C 162 48, 172 60, 170 78 C 168 94, 158 104, 146 104 C 134 104, 126 92, 128 76 C 130 60, 138 48, 148 48 Z",
      // Shoulders & torso
      "M 136 104 L 112 118 L 106 188 L 122 216 L 172 216 L 184 186 L 180 118 L 158 104",
      // Arms in natural stride
      "M 112 118 L 94 174 L 102 212",
      "M 180 118 L 196 170 L 188 206",
      // Stride legs (back leg planted, front leg stepping)
      "M 122 216 L 108 296 L 96 368",
      "M 172 216 L 186 294 L 204 366",
    ],
  },
  {
    id: "low-angle-hero",
    name: "Low-Angle Hero",
    category: "Dynamic",
    tip: "Shoot from waist/chest level angled upward; open shoulders and fill the frame.",
    paths: [
      // Head higher & slightly smaller for upward perspective
      "M 150 62 C 168 62, 180 78, 178 102 C 176 124, 164 136, 150 136 C 136 136, 124 124, 122 102 C 120 78, 132 62, 150 62 Z",
      // Broad open shoulders tapering down
      "M 134 134 L 130 154 L 62 178 L 44 264 L 60 385",
      "M 166 134 L 170 154 L 238 178 L 256 264 L 240 385",
      // Strong torso V-taper
      "M 96 186 L 114 316 L 186 316 L 204 186",
    ],
  },
  {
    id: "golden-hour-selfie",
    name: "Golden Hour Selfie",
    category: "Selfie",
    tip: "Hold camera slightly above eye level at 45°; place eyes along the upper-third line.",
    paths: [
      // Upper-third eyeline guide
      "M 40 133 L 260 133",
      // Tilted head centered-right with eyes near y=133
      "M 158 84 C 186 86, 202 112, 196 146 C 190 178, 168 196, 146 194 C 124 192, 110 168, 114 136 C 118 104, 134 82, 158 84 Z",
      // Neck & angled shoulders + raised selfie arm
      "M 134 190 L 128 222 C 98 232, 74 260, 68 310 L 64 385",
      "M 166 192 L 174 222 C 204 234, 224 258, 232 308 L 246 385",
    ],
  },
];
