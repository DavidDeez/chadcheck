import type { FacialScanResult, UserGender } from "@/types";

export type FaceShapeType =
  | "Oval"
  | "Square"
  | "Diamond"
  | "Heart"
  | "Oblong"
  | "Round";

export interface FaceShapeGuide {
  shape: FaceShapeType;
  tagline: string;
  haircuts: string[];
  framingLabel: string;
  framingTips: string[];
  glasses: string[];
  avoid: string;
}

/**
 * Classifies face shape from deterministic MediaPipe facial ratios
 * (facial_length, jaw_to_cheek, fwhr) and returns gender-tailored style guides.
 */
export function classifyFaceShape(
  scan: FacialScanResult,
  gender: UserGender = "male"
): FaceShapeGuide {
  const isFemale = gender === "female";

  const lengthRatio =
    scan.metrics.find((m) => m.id === "facial_length")?.value ?? 1.33;
  const jawToCheek =
    scan.metrics.find((m) => m.id === "jaw_to_cheek")?.value ?? 0.82;
  const fwhr = scan.metrics.find((m) => m.id === "fwhr")?.value ?? 1.9;

  let shape: FaceShapeType = "Oval";
  if (lengthRatio >= 1.44) {
    shape = "Oblong";
  } else if (jawToCheek >= 0.86 && lengthRatio <= 1.38) {
    shape = "Square";
  } else if (jawToCheek <= 0.74 && fwhr >= 1.88) {
    shape = "Diamond";
  } else if (jawToCheek <= 0.76 && lengthRatio >= 1.3) {
    shape = "Heart";
  } else if (lengthRatio <= 1.24 && fwhr >= 1.96) {
    shape = "Round";
  } else {
    shape = "Oval";
  }

  if (isFemale) {
    const guides: Record<FaceShapeType, FaceShapeGuide> = {
      Oval: {
        shape: "Oval",
        tagline:
          "Balanced length-to-width proportions with a gently tapered jawline — the most versatile shape for almost any style.",
        haircuts: [
          "Long soft layers with face-framing curtain bangs",
          "Collarbone blunt lob with subtle wave texture",
          "Sleek middle-parted blowout",
        ],
        framingLabel: "Brows & Contour",
        framingTips: [
          "Soft angled brows with a natural arch",
          "Light cheekbone blush swept slightly upward",
        ],
        glasses: ["Cat-eye", "Oversized square", "Geometric wire"],
        avoid: "Heavy flat bangs that hide balanced upper-third proportions.",
      },
      Square: {
        shape: "Square",
        tagline:
          "Strong, structured jawline and even cheekbone width — photographs sharply with soft, flowing framing.",
        haircuts: [
          "Feathered long layers starting below the jawline",
          "Side-swept wispy bangs to soften angular corners",
          "Textured collarbone shag with airy ends",
        ],
        framingLabel: "Brows & Contour",
        framingTips: [
          "Softly rounded brow arch to balance jaw angles",
          "Focus highlight on center of forehead and cheekbones",
        ],
        glasses: ["Round wire", "Oval frames", "Soft cat-eye"],
        avoid: "Blunt chin-length bobs that end right at the jaw corner.",
      },
      Diamond: {
        shape: "Diamond",
        tagline:
          "High, expressive cheekbones with a delicate tapered chin — naturally sculpted and striking.",
        haircuts: [
          "Chin-to-collarbone textured bob adding fullness near the jaw",
          "Deep side part with soft waves",
          "Curtain bangs opening at the cheekbones",
        ],
        framingLabel: "Brows & Contour",
        framingTips: [
          "Gently curved brows (avoid overly sharp peaks)",
          "Soft blush placed slightly below cheekbones rather than on the outer edges",
        ],
        glasses: ["Oval", "Rimless", "Soft cat-eye"],
        avoid: "Slicked-back styles with zero volume around the lower face.",
      },
      Heart: {
        shape: "Heart",
        tagline:
          "Expressive upper face and cheekbones tapering smoothly into a defined V-line chin.",
        haircuts: [
          "Long layers with volume from the chin downward",
          "Airy curtain bangs to balance forehead width",
          "Wavy lob tucked behind one ear",
        ],
        framingLabel: "Brows & Contour",
        framingTips: [
          "Low, natural rounded brow arch",
          "Softly balanced lip color to draw focus to the lower third",
        ],
        glasses: ["Light-rimmed aviator", "Oval", "Bottom-heavy frames"],
        avoid: "Excessive crown volume with tapered pin-straight ends.",
      },
      Oblong: {
        shape: "Oblong",
        tagline:
          "Graceful, elongated vertical proportions — looks best with horizontal width and soft wave volume.",
        haircuts: [
          "Shoulder-length layered waves for side fullness",
          "Full or wispy curtain bangs to shorten forehead length",
          "Textured medium bob with flipped ends",
        ],
        framingLabel: "Brows & Contour",
        framingTips: [
          "Straighter, softly extended brows to add horizontal balance",
          "Horizontal blush sweep across the mid-cheek",
        ],
        glasses: ["Tall oversized square", "Round vintage", "Wayfarer"],
        avoid: "Pin-straight extra-long hair with a flat center part.",
      },
      Round: {
        shape: "Round",
        tagline:
          "Youthful, soft cheek fullness with balanced width and length — elevated by vertical framing and clean angles.",
        haircuts: [
          "Long sleek layers falling past the shoulders",
          "Off-center part with subtle crown lift",
          "Long angled lob (shorter in back, longer in front)",
        ],
        framingLabel: "Brows & Contour",
        framingTips: [
          "High, softly defined brow arch to add vertical lift",
          "Subtle diagonal contour under cheekbones toward the jaw",
        ],
        glasses: ["Angular cat-eye", "Rectangular", "Wayfarer"],
        avoid: "Full cheek-length curls or heavy blunt straight-across bangs.",
      },
    };
    return guides[shape];
  }

  const maleGuides: Record<FaceShapeType, FaceShapeGuide> = {
    Oval: {
      shape: "Oval",
      tagline:
        "Balanced proportions with clean symmetry — almost any classic or modern cut works well.",
      haircuts: [
        "Textured crop or French crop with clean taper fade",
        "Classic medium scissor-cut side part or flow",
        "Buzz cut with crisp hairline and stubble",
      ],
      framingLabel: "Beard & Brow Framing",
      framingTips: [
        "3–5 mm even designer stubble keeps jaw definition sharp",
        "Keep eyebrows naturally full, clean only the center",
      ],
      glasses: ["Wayfarer", "Square acetate", "Clubmaster"],
      avoid: "Heavy bangs covering the forehead that round out your proportions.",
    },
    Square: {
      shape: "Square",
      tagline:
        "Broad, masculine jawline and balanced cheekbone structure — naturally strong and angular.",
      haircuts: [
        "Short-to-medium textured quiff or crew cut with tapered sides",
        "Mid-length layered flow swept back off the forehead",
        "Clean skin or low fade with natural messy top",
      ],
      framingLabel: "Beard & Brow Framing",
      framingTips: [
        "Light stubble (2–4 mm) shows off natural jaw angles best",
        "Keep cheek line crisp and neck line two fingers above the Adam's apple",
      ],
      glasses: ["Round metal", "Aviator", "Soft keyhole frames"],
      avoid: "Overly bulky box beards that hide your natural bone structure.",
    },
    Diamond: {
      shape: "Diamond",
      tagline:
        "Prominent cheekbones with a sharper, tapered chin — looks best with texture at the temples and jaw.",
      haircuts: [
        "Medium textured fringe or messy bro-flow with scissor-tapered sides",
        "Side-swept layered cut keeping subtle width at the temples",
        "Textured modern mullet / wolf-taper",
      ],
      framingLabel: "Beard & Brow Framing",
      framingTips: [
        "Short boxed beard or fuller jaw-corner stubble adds lower-third width",
        "Keep chin slightly shorter than the jaw sides to square the lower face",
      ],
      glasses: ["Oval", "Rimless", "Horn-rimmed Clubmaster"],
      avoid: "Ultra-high skin fades that narrow the sides too aggressively.",
    },
    Heart: {
      shape: "Heart",
      tagline:
        "Wider upper third tapering cleanly to a sharp chin — balanced best with medium length and jaw texture.",
      haircuts: [
        "Medium layered flow or curtain fringe with natural movement",
        "Textured side-swept crop with scissor-cut sides",
        "Relaxed wavy middle part",
      ],
      framingLabel: "Beard & Brow Framing",
      framingTips: [
        "Medium stubble or short full beard adds visual weight along the jaw",
        "Keep brows neat and straight rather than overly arched",
      ],
      glasses: ["Light aviator", "Rectangular wire", "Round vintage"],
      avoid: "Tight high fades with tall spiky volume on top.",
    },
    Oblong: {
      shape: "Oblong",
      tagline:
        "Taller vertical face proportions — looks sharpest with moderate top height and natural side fullness.",
      haircuts: [
        "Textured fringe or forward crop to balance vertical length",
        "Scissor-cut medium sides (avoid zero-gap high fades)",
        "Natural wavy side part with low volume",
      ],
      framingLabel: "Beard & Brow Framing",
      framingTips: [
        "Short even stubble rather than a long pointed beard",
        "Keep facial hair trimmed closely under the chin",
      ],
      glasses: ["Tall Wayfarer", "Oversized square", "Round acetate"],
      avoid: "Tall pompadours paired with high skin fades and long goatees.",
    },
    Round: {
      shape: "Round",
      tagline:
        "Softer cheek contours with even width and length — elevated by vertical height and sharper angular lines.",
      haircuts: [
        "Mid-to-high taper fade with structured volume on top",
        "Angular textured quiff or faux hawk",
        "Sharp side part with tight tapered sides",
      ],
      framingLabel: "Beard & Brow Framing",
      framingTips: [
        "Shorter sides with slightly longer chin length creates a sharper V-jaw",
        "Crisp cheek line angled toward the corner of the mouth",
      ],
      glasses: ["Sharp rectangular", "Square Wayfarer", "Angular Clubmaster"],
      avoid: "Round buzz cuts with zero contrast or wide, puffy side hair.",
    },
  };

  return maleGuides[shape];
}
