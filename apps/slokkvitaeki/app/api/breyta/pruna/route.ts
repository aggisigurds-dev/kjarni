import { NextRequest, NextResponse } from "next/server";
import { badReplicate, outputToUrls, runReplicate } from "@/app/api/_lib/replicate";
import {
  buildKontextEditInput,
  buildKontextPoseInput,
  buildPImageEditInput,
  buildQwenPoseInput,
  isEditEngine,
  isPosuVel,
  type EditEngine,
  type PosuVel,
} from "@/app/kjarni/artcraft/breyta/editQuality";
import { isOwnStorageUrl } from "../../_lib/storageUrl";

// Breyta → Hraðbreyta
// quality (sjálfgefið): black-forest-labs/flux-kontext-dev — PNG, go_fast
//   slökkt. ~$0.025, 4–8s. Forgrunnurinn er svo límdur úr frumritinu í vafranum.
// fast: prunaai/p-image-edit — turbo alltaf false + match_input_image.
//   Líkanið skilar samt ~1 MP JPEG (~150–300 kB). Nota aðeins til ítrunar.
//
// posa (Skýjahreyfi V3): sama manneskja í nýrri stellingu, notað sem lokarammi
//   búts. Fer framhjá forgrunnsvörninni (hún bannar líkaninu að breyta stellingu)
//   og keyrir hvorki andlitsskipti né stækkun á eftir. Vél „kontext“ (sjálfgefin)
//   lýsir pósunni í texta; „qwen“ (qwen/qwen-image-edit-plus, ~$0.03) fær
//   teiknaða beinagrind pósunnar með sem aðra mynd.
//
// preserveFace: Þegar ON chain-ast útkoman gegnum noahgsolomon/face-swap
// með upprunalega myndinni sem andlits-source. Pixel-perfect andlit,
// tvöfaldar kostnað og tíma. Sama mynstur og Endurljós.
//
// autoUpscale: Þegar ON chain-ast útkoman líka gegnum topazlabs/image-upscale
// 2x (Standard V2) í lokin. Sleppum þessu þegar forgrunnurinn er varðveittur
// í vafranum (þá er útkoman þegar í upprunalegri upplausn).

// 150s þegar bæði face-swap og auto-upscale keyra á eftir.
export const maxDuration = 150;

function bad(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

export async function POST(req: NextRequest) {
  const functionStart = Date.now();
  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    return bad(500, "REPLICATE_API_TOKEN vantar í umhverfisbreytur — sjá Vercel Settings → Environment Variables.");
  }

  let body: {
    image?: string;
    prompt?: string;
    seed?: number;
    engine?: EditEngine;
    preserveFace?: boolean;
    keepForeground?: boolean;
    autoUpscale?: boolean;
    disableSafetyChecker?: boolean;
    posa?: { vel?: PosuVel; beinagrind?: string };
  };
  try {
    body = await req.json();
  } catch {
    return bad(400, "Ógilt JSON");
  }

  const prompt = body.prompt?.trim();
  if (!prompt) return bad(400, "prompt vantar");
  if (typeof body.image !== "string" || !isOwnStorageUrl(body.image)) {
    return bad(400, "image vantar");
  }

  if (body.posa && typeof body.posa === "object") {
    const vel: PosuVel = isPosuVel(body.posa.vel) ? body.posa.vel : "kontext";
    const beinagrind = body.posa.beinagrind;
    if (vel === "qwen" && (typeof beinagrind !== "string" || !isOwnStorageUrl(beinagrind))) {
      return bad(400, "beinagrind vantar");
    }
    try {
      const output =
        vel === "qwen"
          ? await runReplicate({
              token,
              owner: "qwen",
              name: "qwen-image-edit-plus",
              input: buildQwenPoseInput({
                image: body.image,
                beinagrind: beinagrind as string,
                prompt,
                seed: body.seed,
                disableSafetyChecker: body.disableSafetyChecker,
              }),
              functionStart,
              budgetMs: 90_000,
            })
          : await runReplicate({
              token,
              owner: "black-forest-labs",
              name: "flux-kontext-dev",
              input: buildKontextPoseInput({
                image: body.image,
                prompt,
                seed: body.seed,
                disableSafetyChecker: body.disableSafetyChecker,
              }),
              functionStart,
              budgetMs: 90_000,
            });
      return NextResponse.json({ images: outputToUrls(output) });
    } catch (err) {
      const r = badReplicate(err);
      return bad(r.status, r.error);
    }
  }

  const engine: EditEngine = isEditEngine(body.engine) ? body.engine : "quality";
  const keepForeground = body.keepForeground !== false;
  const input =
    engine === "quality"
      ? buildKontextEditInput({
          image: body.image,
          prompt,
          seed: body.seed,
          disableSafetyChecker: body.disableSafetyChecker,
          keepForeground,
        })
      : buildPImageEditInput({
          image: body.image,
          prompt,
          seed: body.seed,
          disableSafetyChecker: body.disableSafetyChecker,
          keepForeground,
        });

  try {
    const modelBudget = body.preserveFace === true ? 30_000 : 60_000;
    const output = await runReplicate({
      token,
      owner: engine === "quality" ? "black-forest-labs" : "prunaai",
      name: engine === "quality" ? "flux-kontext-dev" : "p-image-edit",
      input,
      functionStart,
      budgetMs: modelBudget,
    });
    let urls = outputToUrls(output);

    // Seinni skref (optional): face-swap með upprunalega andlitinu til að
    // tryggja pixel-perfect identity. Keyrir á hvert pruna-output með
    // upprunalegu myndinni sem andlits-source. Tvöfaldar kostnað og tíma.
    if (body.preserveFace === true && urls.length > 0) {
      const faceSwapped: string[] = [];
      for (const editedUrl of urls) {
        const swapOutput = await runReplicate({
          token,
          owner: "noahgsolomon",
          name: "face-swap",
          input: {
            // input_image: myndin sem andlitið er sett á (breytta myndin)
            // swap_image: andlits-source (upprunalega myndin)
            input_image: editedUrl,
            swap_image: body.image,
          },
          functionStart,
          budgetMs: 90_000,
        });
        const swapped = outputToUrls(swapOutput);
        if (swapped[0]) faceSwapped.push(swapped[0]);
      }
      if (faceSwapped.length > 0) urls = faceSwapped;
    }

    // Þriðja skref (optional): auto-upscale með topazlabs/image-upscale 2x
    // (Standard V2 enhance, enginn face-enhancement því face-swap er núþegar
    // keyrður). Þetta gefur útkomuna strax í fullgæða.
    if (body.autoUpscale === true && !keepForeground && urls.length > 0) {
      const upscaled: string[] = [];
      for (const url of urls) {
        try {
          const upOutput = await runReplicate({
            token,
            owner: "topazlabs",
            name: "image-upscale",
            input: {
              image: url,
              enhance_model: "Standard V2",
              upscale_factor: "2x",
              face_enhancement: false,
              face_enhancement_creativity: 0,
              face_enhancement_strength: 0.8,
              subject_detection: "None",
              output_format: "png",
            },
            functionStart,
            budgetMs: 100_000,
          });
          const upUrls = outputToUrls(upOutput);
          if (upUrls[0]) upscaled.push(upUrls[0]);
        } catch {
          // Ef upscale mistekst, höldum upprunalegu útkomunni frekar en að
          // kasta heildinni. Notandi fær pruna-mynd en ekki fullupplausn.
          upscaled.push(url);
        }
      }
      if (upscaled.length > 0) urls = upscaled;
    }

    return NextResponse.json({ images: urls });
  } catch (err) {
    const r = badReplicate(err);
    return bad(r.status, r.error);
  }
}
