export type PoseCategory = "Portrait" | "Street" | "Seated" | "Creative";

export const POSE_CATEGORIES: PoseCategory[] = [
  "Portrait",
  "Street",
  "Seated",
  "Creative",
];

export interface PoseCrosshair {
  x: number;
  y: number;
}

export interface PosePreset {
  id: string;
  name: string;
  category: PoseCategory;
  tip: string;
  /** Primary anatomical wireframe paths (head/jaw contour, torso, spine, limbs) in viewBox="0 0 300 400" */
  wireframePaths: string[];
  /** Alignment guide paths (head centerline + gaze, eye-level alignment line, shoulder slope line) */
  guidePaths: string[];
  /** Subtle rule-of-thirds / joint crosshair markers */
  crosshairs: PoseCrosshair[];
}

export const POSE_PRESETS: PosePreset[] = [
  {
    id: "editorial-portrait",
    name: "Editorial Portrait",
    category: "Portrait",
    tip: "3/4 head turn, chin slightly forward and down; align eyes with the upper-third line.",
    wireframePaths: [
      "M 154 78 C 178 78, 192 102, 189 134 C 187 152, 178 168, 162 178 C 151 185, 138 184, 128 174 C 117 162, 113 142, 115 120 C 117 94, 132 78, 154 78 Z",
      "M 122 126 C 117 130, 117 142, 123 146",
      "M 134 178 L 130 212 C 100 222, 68 242, 56 292 L 48 386",
      "M 164 178 L 172 210 C 204 224, 232 248, 244 298 L 252 386",
      "M 149 184 C 148 232, 146 294, 148 378",
      "M 108 234 C 134 246, 168 244, 194 230",
    ],
    guidePaths: [
      "M 158 74 C 162 108, 160 144, 152 184",
      "M 158 122 L 184 120",
      "M 34 124 L 266 124",
      "M 64 246 L 234 222",
    ],
    crosshairs: [
      { x: 100, y: 133 },
      { x: 200, y: 133 },
      { x: 158, y: 124 },
    ],
  },
  {
    id: "golden-hour-selfie",
    name: "Golden Hour Selfie",
    category: "Portrait",
    tip: "Hold camera 15° above eye level; place eyes on the upper-third line and tilt chin toward light.",
    wireframePaths: [
      "M 160 80 C 188 84, 204 110, 196 144 C 190 166, 174 184, 154 190 C 138 194, 122 184, 114 166 C 106 146, 108 118, 118 98 C 128 82, 144 78, 160 80 Z",
      "M 134 186 L 126 218 C 96 228, 72 258, 64 312 L 58 386",
      "M 166 188 L 176 218 C 206 232, 226 258, 234 310 L 248 386",
      "M 234 310 L 256 244",
    ],
    guidePaths: [
      "M 162 80 C 158 116, 152 152, 146 188",
      "M 34 133 L 266 133",
      "M 76 248 L 222 224",
    ],
    crosshairs: [
      { x: 100, y: 133 },
      { x: 200, y: 133 },
      { x: 156, y: 133 },
    ],
  },
  {
    id: "over-the-shoulder",
    name: "Over-the-Shoulder Glance",
    category: "Portrait",
    tip: "Turn torso 60° away, drop the front shoulder low, and glance back toward the lens.",
    wireframePaths: [
      "M 160 76 C 184 78, 198 100, 194 128 C 190 148, 178 164, 160 172 C 146 178, 130 172, 122 158 C 114 142, 114 118, 120 98 C 126 82, 142 74, 160 76 Z",
      "M 136 170 L 106 208 L 84 294 L 82 384",
      "M 168 168 L 204 196 L 222 288 L 218 384",
      "M 106 208 C 124 226, 134 268, 124 336",
      "M 148 174 C 144 232, 148 302, 154 382",
    ],
    guidePaths: [
      "M 162 76 C 166 108, 166 140, 158 172",
      "M 164 118 L 136 120",
      "M 34 118 L 266 118",
      "M 96 214 L 214 188",
    ],
    crosshairs: [
      { x: 100, y: 133 },
      { x: 200, y: 133 },
      { x: 164, y: 118 },
    ],
  },
  {
    id: "hand-on-chin",
    name: "Hand-on-Chin Close-Up",
    category: "Portrait",
    tip: "Rest fingertips lightly along the jawline without squishing the cheek; keep elbow angled out.",
    wireframePaths: [
      "M 150 74 C 176 74, 192 98, 188 130 C 185 150, 174 166, 156 174 C 142 180, 126 174, 118 160 C 110 144, 108 120, 114 98 C 120 82, 134 74, 150 74 Z",
      "M 132 174 L 128 208 C 96 220, 68 242, 56 296 L 52 386",
      "M 166 174 L 174 208 C 204 222, 232 246, 242 296 L 248 386",
      // Raised forearm & soft fingers resting under chin
      "M 108 386 L 120 278 L 144 182 L 160 170",
      "M 152 172 L 166 156",
    ],
    guidePaths: [
      "M 150 72 L 146 176",
      "M 150 118 L 178 118",
      "M 34 118 L 266 118",
      "M 72 242 L 228 228",
    ],
    crosshairs: [
      { x: 100, y: 133 },
      { x: 200, y: 133 },
      { x: 148, y: 174 },
    ],
  },
  {
    id: "street-full-body",
    name: "Street Walking Stride",
    category: "Street",
    tip: "Step mid-stride with weight on the back leg; align torso on the left or right third.",
    wireframePaths: [
      "M 148 44 C 162 44, 172 56, 170 74 C 169 88, 160 98, 148 100 C 136 98, 128 88, 128 72 C 128 56, 136 44, 148 44 Z",
      "M 136 100 L 110 116 L 104 186 L 120 214 L 174 214 L 186 184 L 182 116 L 158 100",
      "M 148 102 L 147 214",
      "M 110 116 L 92 172 L 100 212",
      "M 182 116 L 198 168 L 190 206",
      "M 122 214 L 108 294 L 94 372",
      "M 172 214 L 188 292 L 208 370",
    ],
    guidePaths: [
      "M 149 42 L 148 100",
      "M 40 70 L 260 70",
      "M 102 118 L 190 114",
    ],
    crosshairs: [
      { x: 100, y: 133 },
      { x: 200, y: 133 },
      { x: 100, y: 267 },
      { x: 200, y: 267 },
    ],
  },
  {
    id: "leaning-wall-casual",
    name: "Leaning Wall Casual",
    category: "Street",
    tip: "Lean one shoulder against the wall, cross the front ankle lightly, and tuck one hand in pocket.",
    wireframePaths: [
      // Vertical wall reference line on left
      "M 64 26 L 64 384",
      // Head slightly tilted away from wall
      "M 136 56 C 152 56, 162 68, 160 88 C 158 104, 148 114, 134 114 C 120 114, 112 102, 112 86 C 112 68, 122 56, 136 56 Z",
      // Torso leaning into wall
      "M 122 114 L 94 134 L 106 226 L 164 226 L 172 138 L 146 114",
      "M 134 116 C 128 156, 130 194, 134 226",
      // Arms (left bent against wall/hip, right relaxed in pocket)
      "M 94 134 L 82 184 L 106 220",
      "M 172 138 L 182 188 L 160 226",
      // Crossed casual legs
      "M 118 226 L 116 304 L 118 374",
      "M 154 226 L 138 298 L 154 370",
    ],
    guidePaths: [
      "M 138 54 L 134 114",
      "M 42 84 L 258 84",
      "M 86 132 L 180 140",
    ],
    crosshairs: [
      { x: 100, y: 133 },
      { x: 200, y: 133 },
      { x: 134, y: 226 },
    ],
  },
  {
    id: "power-stance",
    name: "Power Stance",
    category: "Street",
    tip: "Square shoulders or angle 10°, hands on hips or in pockets, elbows slightly back to create space.",
    wireframePaths: [
      "M 150 52 C 166 52, 178 66, 176 88 C 174 108, 162 120, 150 122 C 138 120, 126 108, 124 88 C 122 66, 134 52, 150 52 Z",
      "M 136 120 L 100 140 L 114 232 L 186 232 L 200 140 L 164 120",
      "M 150 122 L 150 232",
      "M 100 140 L 74 196 L 114 230",
      "M 200 140 L 226 196 L 186 230",
      "M 122 232 L 106 312 L 96 376",
      "M 178 232 L 194 312 L 204 376",
    ],
    guidePaths: [
      "M 150 50 L 150 122",
      "M 42 84 L 258 84",
      "M 86 140 L 214 140",
    ],
    crosshairs: [
      { x: 100, y: 133 },
      { x: 200, y: 133 },
      { x: 114, y: 230 },
      { x: 186, y: 230 },
    ],
  },
  {
    id: "cafe-desk-candid",
    name: "Cafe / Desk Candid",
    category: "Seated",
    tip: "Lean torso 15° toward the window light; rest forearms lightly on the table.",
    wireframePaths: [
      "M 164 78 C 186 80, 199 102, 195 130 C 192 148, 182 162, 168 170 C 156 176, 142 174, 134 162 C 125 148, 124 126, 128 106 C 133 88, 146 76, 164 78 Z",
      "M 144 168 L 136 196 C 104 206, 84 230, 78 268 L 72 326",
      "M 174 168 L 184 194 C 212 206, 226 232, 224 270 L 214 324",
      "M 158 174 C 152 224, 146 274, 142 324",
      "M 78 268 L 114 316 L 164 322",
      "M 224 270 L 194 316 L 152 324",
      "M 32 332 L 268 332",
    ],
    guidePaths: [
      "M 166 76 C 170 106, 168 138, 162 172",
      "M 168 118 L 194 114",
      "M 34 118 L 266 118",
      "M 78 228 L 222 214",
    ],
    crosshairs: [
      { x: 100, y: 133 },
      { x: 200, y: 133 },
      { x: 158, y: 322 },
    ],
  },
  {
    id: "window-side-profile",
    name: "Window Side Profile",
    category: "Seated",
    tip: "Sit parallel to the window, turn nose 75° toward the glass for crisp side-lit jawline.",
    wireframePaths: [
      // Side profile head & nose/jaw silhouette facing right
      "M 136 74 C 160 74, 178 90, 182 114 L 188 128 L 180 136 L 182 152 C 178 168, 162 176, 144 176 C 122 174, 108 152, 110 124 C 112 94, 120 74, 136 74 Z",
      // Neck, upright seated back & front chest
      "M 124 172 L 112 208 L 100 326 L 168 326 L 176 218 L 156 176",
      "M 132 180 C 126 230, 122 276, 122 324",
      // Arm resting on lap/sill
      "M 140 208 L 178 274 L 216 286",
      // Window frame cue on right
      "M 244 28 L 244 374",
    ],
    guidePaths: [
      "M 148 74 L 146 176",
      "M 164 118 L 210 118",
      "M 34 118 L 266 118",
      "M 104 208 L 190 218",
    ],
    crosshairs: [
      { x: 100, y: 133 },
      { x: 200, y: 133 },
      { x: 182, y: 118 },
    ],
  },
  {
    id: "steps-curb-sit",
    name: "Steps / Curb Sit",
    category: "Seated",
    tip: "Stagger feet on different step levels, lean elbows onto knees, and keep spine long.",
    wireframePaths: [
      // Head slightly forward
      "M 138 66 C 158 66, 170 84, 168 108 C 166 128, 154 142, 138 144 C 122 142, 112 128, 110 108 C 108 84, 120 66, 138 66 Z",
      // Leaning seated torso
      "M 124 142 L 106 164 L 96 244 L 158 256 L 172 172 L 152 142",
      "M 136 146 C 130 184, 126 218, 126 248",
      // Staggered knees & feet on steps
      "M 100 244 L 188 262 L 174 366",
      "M 156 254 L 228 286 L 214 380",
      // Elbows resting on knees
      "M 106 164 L 122 224 L 172 252",
      "M 172 172 L 194 226 L 178 256",
      // Step lines
      "M 36 296 L 264 296",
      "M 36 352 L 264 352",
    ],
    guidePaths: [
      "M 140 64 C 142 92, 142 118, 140 144",
      "M 140 100 L 166 102",
      "M 34 100 L 266 100",
      "M 96 160 L 182 176",
    ],
    crosshairs: [
      { x: 100, y: 133 },
      { x: 200, y: 133 },
      { x: 188, y: 262 },
    ],
  },
  {
    id: "low-angle-hero",
    name: "Low-Angle Hero",
    category: "Creative",
    tip: "Shoot from waist height angled up; open shoulders wide and lift chin slightly.",
    wireframePaths: [
      "M 150 56 C 168 56, 180 72, 178 96 C 176 116, 164 130, 150 132 C 136 130, 124 116, 122 96 C 120 72, 132 56, 150 56 Z",
      "M 134 130 L 128 150 L 58 176 L 40 264 L 56 386",
      "M 166 130 L 172 150 L 242 176 L 260 264 L 244 386",
      "M 92 184 L 112 318 L 188 318 L 208 184",
      "M 150 134 L 150 318",
      "M 98 214 C 126 226, 174 226, 202 214",
    ],
    guidePaths: [
      "M 150 54 L 150 132",
      "M 42 90 L 258 90",
      "M 52 176 L 248 176",
    ],
    crosshairs: [
      { x: 100, y: 133 },
      { x: 200, y: 133 },
      { x: 150, y: 90 },
    ],
  },
  {
    id: "negative-space-thirds",
    name: "Rule-of-Thirds Negative Space",
    category: "Creative",
    tip: "Place subject strictly on the left vertical third and leave 2/3 open sky or architecture.",
    wireframePaths: [
      // Subject placed on left third (x ~ 100)
      "M 98 86 C 114 86, 124 98, 122 118 C 120 134, 110 144, 98 144 C 86 144, 76 134, 74 118 C 72 98, 82 86, 98 86 Z",
      "M 86 144 L 64 164 L 60 258 L 136 258 L 132 164 L 110 144",
      "M 98 146 L 98 258",
      "M 76 258 L 70 368",
      "M 120 258 L 126 368",
      // Negative space framing bracket on right 2/3
      "M 176 74 L 262 74 L 262 326 L 176 326",
    ],
    guidePaths: [
      "M 98 84 L 98 144",
      "M 98 112 L 134 112",
      "M 34 112 L 266 112",
      "M 60 162 L 136 162",
    ],
    crosshairs: [
      { x: 100, y: 133 },
      { x: 200, y: 133 },
      { x: 100, y: 267 },
      { x: 200, y: 267 },
    ],
  },
];
