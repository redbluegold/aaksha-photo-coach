export type PoseCategory = "Portrait" | "Street" | "Seated" | "Creative" | "Group";

export const POSE_CATEGORIES: PoseCategory[] = [
  "Portrait",
  "Street",
  "Seated",
  "Creative",
  "Group",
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
  {
    id: "duo-side-by-side",
    name: "Duo Side-by-Side",
    category: "Group",
    tip: "Stagger head heights slightly and angle both torsos 20° inward toward the center.",
    wireframePaths: [
      // Left person (slightly taller)
      "M 106 86 C 122 86, 132 100, 130 122 C 128 140, 118 150, 106 150 C 94 150, 84 140, 82 122 C 80 100, 90 86, 106 86 Z",
      "M 92 150 L 66 174 L 62 294 L 58 380",
      "M 120 150 L 146 176 L 148 294 L 146 380",
      // Right person (slightly lower, angled inward)
      "M 194 104 C 210 104, 220 118, 218 140 C 216 158, 206 168, 194 168 C 182 168, 172 158, 170 140 C 168 118, 178 104, 194 104 Z",
      "M 180 168 L 154 192 L 152 302 L 154 380",
      "M 208 168 L 234 190 L 238 302 L 242 380",
    ],
    guidePaths: [
      "M 106 84 L 106 150",
      "M 194 102 L 194 168",
      "M 36 118 L 264 134",
      "M 64 174 L 236 192",
    ],
    crosshairs: [
      { x: 106, y: 118 },
      { x: 194, y: 136 },
    ],
  },
  {
    id: "trio-triangle-v",
    name: "Trio Triangle V-Shape",
    category: "Group",
    tip: "Center person slightly back or higher to form a balanced triangle; keep outer faces clear of frame edges.",
    wireframePaths: [
      // Center apex person
      "M 150 66 C 164 66, 174 78, 172 98 C 170 114, 160 124, 150 124 C 140 124, 130 114, 128 98 C 126 78, 136 66, 150 66 Z",
      "M 136 124 L 114 148 L 116 250",
      "M 164 124 L 186 148 L 184 250",
      // Left foreground person
      "M 86 116 C 100 116, 110 128, 108 148 C 106 164, 96 174, 86 174 C 76 174, 66 164, 64 148 C 62 128, 72 116, 86 116 Z",
      "M 72 174 L 48 198 L 44 378",
      "M 100 174 L 122 198 L 124 378",
      // Right foreground person
      "M 214 116 C 228 116, 238 128, 236 148 C 234 164, 224 174, 214 174 C 204 174, 194 164, 192 148 C 190 128, 200 116, 214 116 Z",
      "M 200 174 L 178 198 L 176 378",
      "M 228 174 L 252 198 L 256 378",
    ],
    guidePaths: [
      // Triangle formation guide
      "M 150 96 L 86 146 L 214 146 Z",
      "M 36 146 L 264 146",
    ],
    crosshairs: [
      { x: 150, y: 96 },
      { x: 86, y: 146 },
      { x: 214, y: 146 },
    ],
  },
  {
    id: "squad-staggered-editorial",
    name: "Squad Staggered Editorial",
    category: "Group",
    tip: "Vary all 4 head heights across upper and middle thirds; avoid a flat horizontal line-up.",
    wireframePaths: [
      // Person 1 (far left, mid-high)
      "M 66 96 C 78 96, 86 106, 84 122 C 82 136, 74 144, 66 144 C 58 144, 50 136, 48 122 C 46 106, 54 96, 66 96 Z",
      "M 54 144 L 38 168 L 36 374",
      "M 78 144 L 94 168 L 92 374",
      // Person 2 (inner left, highest)
      "M 122 68 C 134 68, 142 78, 140 94 C 138 108, 130 116, 122 116 C 114 116, 106 108, 104 94 C 102 78, 110 68, 122 68 Z",
      "M 110 116 L 94 140 L 94 374",
      "M 134 116 L 150 140 L 148 374",
      // Person 3 (inner right, lower)
      "M 178 112 C 190 112, 198 122, 196 138 C 194 152, 186 160, 178 160 C 170 160, 162 152, 160 138 C 158 122, 166 112, 178 112 Z",
      "M 166 160 L 150 184 L 150 374",
      "M 190 160 L 206 184 L 206 374",
      // Person 4 (far right, mid)
      "M 234 86 C 246 86, 254 96, 252 112 C 250 126, 242 134, 234 134 C 226 134, 218 126, 216 112 C 214 96, 222 86, 234 86 Z",
      "M 222 134 L 206 158 L 208 374",
      "M 246 134 L 262 158 L 264 374",
    ],
    guidePaths: [
      // Staggered zig-zag eyeline
      "M 66 120 L 122 92 L 178 136 L 234 110",
      "M 36 133 L 264 133",
    ],
    crosshairs: [
      { x: 66, y: 120 },
      { x: 122, y: 92 },
      { x: 178, y: 136 },
      { x: 234, y: 110 },
    ],
  },
  {
    id: "seated-standing-group",
    name: "Seated + Standing Group",
    category: "Group",
    tip: "Keep 2 seated anchors in front and 2 standing anchors behind the gaps so nobody is blocked.",
    wireframePaths: [
      // Back row left (standing)
      "M 110 66 C 122 66, 130 76, 128 92 C 126 106, 118 114, 110 114 C 102 114, 94 106, 92 92 C 90 76, 98 66, 110 66 Z",
      "M 98 114 L 78 138 L 78 240",
      "M 122 114 L 142 138 L 142 240",
      // Back row right (standing)
      "M 190 66 C 202 66, 210 76, 208 92 C 206 106, 198 114, 190 114 C 182 114, 174 106, 172 92 C 170 76, 178 66, 190 66 Z",
      "M 178 114 L 158 138 L 158 240",
      "M 202 114 L 222 138 L 222 240",
      // Front row left (seated)
      "M 84 164 C 96 164, 104 174, 102 190 C 100 204, 92 212, 84 212 C 76 212, 68 204, 66 190 C 64 174, 72 164, 84 164 Z",
      "M 72 212 L 50 236 L 54 344 L 114 344 L 118 236 L 96 212",
      // Front row right (seated)
      "M 216 164 C 228 164, 236 174, 234 190 C 232 204, 224 212, 216 212 C 208 212, 200 204, 198 190 C 196 174, 204 164, 216 164 Z",
      "M 204 212 L 182 236 L 186 344 L 246 344 L 250 236 L 228 212",
    ],
    guidePaths: [
      "M 42 90 L 258 90",
      "M 42 188 L 258 188",
      "M 36 276 L 264 276",
    ],
    crosshairs: [
      { x: 110, y: 90 },
      { x: 190, y: 90 },
      { x: 84, y: 188 },
      { x: 216, y: 188 },
    ],
  },
];
