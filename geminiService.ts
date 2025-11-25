
import { GoogleGenAI, Modality, Part } from "@google/genai";
import { ImageFile, Character } from '../types';

const fileToGenerativePart = async (file: File): Promise<Part> => {
  const base64EncodedDataPromise = new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.readAsDataURL(file);
  });
  const base64EncodedData = await base64EncodedDataPromise;
  return {
    inlineData: {
      data: base64EncodedData,
      mimeType: file.type,
    },
  };
};

/**
 * Uses Gemini 3 Pro to optimize the raw prompt into a detailed visual description.
 * This acts as the "Brain" before the "Artist" (Image Model) works.
 */
const optimizePrompt = async (
    apiKey: string,
    originalPrompt: string,
    characterNames: string[],
    bgContext: string
): Promise<string> => {
    try {
        const ai = new GoogleGenAI({ apiKey: apiKey });
        
        const systemPrompt = `
            You are an expert Visual Prompt Engineer for AI Image Generation.
            Your task is to enhance the user's raw request into a highly detailed, cinematic, and logically consistent scene description.
            
            **Context:**
            - The user is providing reference images for specific characters named: ${JSON.stringify(characterNames)}.
            - Background Setting: ${bgContext}.
            
            **Instructions:**
            1. Analyze the User's Request: "${originalPrompt}".
            2. Expand on visual details: Lighting, Composition, Color Palette, Texture, Mood, and Action.
            3. **CRITICAL:** If the user mentions a character name (e.g. "${characterNames.join('", "')}"), YOU MUST PRESERVE THAT NAME EXACTLY in your output so the image generator knows which reference to apply.
            4. Keep the output in English for best generation results, even if input is Vietnamese.
            5. Output ONLY the optimized prompt text. No explanations.
        `;

        // Using gemini-3-pro-preview for high reasoning capabilities ("Thinking")
        const response = await ai.models.generateContent({
            model: 'gemini-3-pro-preview', 
            contents: { parts: [{ text: systemPrompt }] },
            config: {
                // Enable thinking to plan the scene composition logic
                thinkingConfig: { thinkingBudget: 1024 } 
            }
        });
        
        const optimizedText = response.text ? response.text.trim() : originalPrompt;
        return optimizedText;
    } catch (error) {
        console.warn("Prompt optimization failed, using original:", error);
        return originalPrompt;
    }
}

export const generateImage = async (
    apiKey: string,
    prompt: string,
    background: ImageFile | null,
    characters: Character[],
    keepBackground: boolean,
    aspectRatio: string
): Promise<string | null> => {
    try {
        const ai = new GoogleGenAI({ apiKey: apiKey });

        const selectedCharacters = characters.filter(c => c.isSelected && c.image);
        if (selectedCharacters.length === 0) {
            throw new Error("Vui lòng chọn ít nhất một nhân vật.");
        }

        // 1. Construct Background Instructions
        let bgInstruction = "";
        let bgPart: Part | null = null;
        
        if (background) {
            bgPart = await fileToGenerativePart(background.file);
            bgInstruction = keepBackground 
                ? "Strictly preserve the environment/background from the reference image provided." 
                : "Use the reference background image as inspiration for the setting/location.";
        } else {
            bgInstruction = "Generate a suitable background based on the scene description.";
        }

        // 2. OPTIMIZE PROMPT (The "Brain" Step)
        // We optimize BEFORE constructing the final payload for the image model
        const optimizedPrompt = await optimizePrompt(
            apiKey,
            prompt, 
            selectedCharacters.map(c => c.name), 
            bgInstruction
        );
        
        // 3. Construct Payload for Image Model
        const allParts: Part[] = [];

        // Add Background Reference if exists
        if (bgPart) {
            allParts.push(bgPart);
            allParts.push({ text: "REFERENCE BACKGROUND IMAGE ABOVE." });
        }

        // Add Character References
        for (const char of selectedCharacters) {
            const charPart = await fileToGenerativePart(char.image!.file);
            allParts.push(charPart);
            // Crucial: Tell Gemini this specific image belongs to this specific name
            allParts.push({ 
                text: `REFERENCE IMAGE FOR CHARACTER NAMED: "${char.name}".` 
            });
        }

        // 4. Final Instruction combining Reference logic + Optimized Prompt
        const fullPrompt = `
            **System Instruction:** You are an advanced image generation engine. 
            
            **Task:** Generate a high-quality image based on the PROMPT below, utilizing the REFERENCE IMAGES provided above.
            
            **The PROMPT (Optimized Scene Description):**
            "${optimizedPrompt}"
            
            **Constraint Checklist:**
            1. Identify characters in the PROMPT by name.
            2. Match them to the REFERENCE IMAGES labeled with those names.
            3. Apply the facial features, hair, and costume from the references STRICTLY.
            4. Apply the background strategy: ${bgInstruction}
            
            **Output:** Generate ONLY the final image.
        `;

        allParts.push({ text: fullPrompt });

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image', // The "Artist"
            contents: { parts: allParts },
            config: {
                responseModalities: [Modality.IMAGE],
                imageConfig: {
                    aspectRatio: aspectRatio,
                }
            },
        });
        
        for (const part of response.candidates[0].content.parts) {
            if (part.inlineData) {
                const base64ImageBytes: string = part.inlineData.data;
                return `data:${part.inlineData.mimeType};base64,${base64ImageBytes}`;
            }
        }

        return null;

    } catch (error) {
        console.error("Error generating image with Gemini:", error);
        throw new Error("Không thể tạo ảnh. Vui lòng kiểm tra API Key hoặc thử lại.");
    }
};
