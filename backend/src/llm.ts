import {GoogleGenAI} from "@google/genai";

const MODEL = "gemini-3.5-flash-lite";
const TIMEOUT_MS = 15000;

// Asks the LLM which of the allowed skills a task needs, based on its title
export async function identifySkills(title: string, allowed: string[]): Promise<string[]> {
    if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set");
    const ai = new GoogleGenAI({apiKey: process.env.GEMINI_API_KEY});

    const request = ai.interactions.create({
        model: MODEL,
        input:
            "Choose the skills needed to complete this software task. " +
            "Choose at least one, and only those clearly needed.\n" +
            "Task title: " + JSON.stringify(title),
        response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
                type: "object",
                properties: {
                    skills: {type: "array", items: {type: "string", enum: allowed}},
                },
                required: ["skills"],
            },
        },
    });
    const timeout = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error("LLM timed out")), TIMEOUT_MS);
    });

    const interaction = await Promise.race([request, timeout]);
    const answer = JSON.parse(interaction.output_text ?? "{}");

    // Never trust the reply: keep only skills that really exist
    const skills = allowed.filter((name) => answer.skills.includes(name));
    if (skills.length === 0) throw new Error("LLM returned no valid skills");
    return skills;
}