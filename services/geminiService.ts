
import { GoogleGenAI } from "@google/genai";

// Always use const ai = new GoogleGenAI({apiKey: process.env.API_KEY});
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const GeminiService = {
  generateReflection: async (reflection: string, mood: string, goalsMet: string[], allGoalsCount: number) => {
    try {
      const prompt = `
        You are a calm, non-judgmental accountability coach for the I.M.A.G.E. app.
        The user just finished their daily check-in.
        Mood: ${mood}
        Reflection: "${reflection}"
        Goals completed today: ${goalsMet.length} out of ${allGoalsCount}.

        Provide a short (2-3 sentence) response that is empathetic, reflective, and supportive. 
        Focus on the journey rather than just the metrics. 
        Keep it warm and non-prescriptive.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
          temperature: 0.7,
        }
      });

      return response.text || "Thank you for sharing your journey today. Every step counts.";
    } catch (error) {
      console.error("Gemini Error:", error);
      return "Your reflection has been noted. Take a deep breath and rest well.";
    }
  },

  generateNudgeText: async (goalTitle: string) => {
    try {
      const prompt = `
        You are the gentle voice of the I.M.A.G.E. accountability app.
        Generate a one-sentence nudge for the goal: "${goalTitle}".
        Tone: Supportive, calm, non-urgent. 
        Avoid words like "Don't forget", "Task", "Deadline", "Required".
        Use words like "Invitation", "Space", "Presence", "Rhythm".
        Example: "A quiet space for your Morning Silence awaits whenever you are ready."
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: { temperature: 0.8 }
      });

      return response.text?.trim() || `The space for your ${goalTitle} remains open for you.`;
    } catch (error) {
      return `The space for your ${goalTitle} remains open for you.`;
    }
  },

  generateWeeklySummary: async (weekData: any) => {
    try {
      const prompt = `
        You are a calm, non-judgmental accountability guide for the I.M.A.G.E. app.
        You are providing a "Weekly Summation" for a user.
        
        Week Data:
        - Week Number: ${weekData.weekNumber}
        - Goals: ${JSON.stringify(weekData.goalStats)}
        - Reflections Summary: ${weekData.reflections.join('; ')}
        - Overall Consistency: ${weekData.overallConsistency}%
        
        Provide a neutral, insightful, and growth-oriented summary (3-4 sentences). 
        Avoid judgmental language like "failure", "bad", or "disappointing". 
        Instead, use terms like "rhythm", "presence", "seasons", and "quietness".
        Focus on the pattern of movement and what it suggests about the user's current internal season.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
          temperature: 0.6,
        }
      });

      return response.text || "This week offered a unique rhythm. Your presence is the most valuable part of the journey.";
    } catch (error) {
      console.error("Gemini Weekly Error:", error);
      return "The patterns of your week have been observed. May next week bring further clarity.";
    }
  },

  generateCollectiveReflections: async (aggregates: any) => {
    try {
      const prompt = `
        You are the "Oracle of the Whole" for a cohort-based accountability sanctuary called I.M.A.G.E.
        Provide a collective reflection for the entire group based on these anonymized metrics:
        - Total Minutes Honored by Group: ${aggregates.totalMinutes}
        - Average Cohort Integrity: ${aggregates.averageIntegrity}%
        - Mood Distribution: ${JSON.stringify(aggregates.moodCounts)}
        - Active Members: ${aggregates.activeMembersCount}

        Tone: Extremely calm, poetic, and neutral. Do not use corporate speak or "congratulations".
        Instead of "productivity", use "movement". Instead of "performance", use "integrity".
        Speak to the "shared season" the group is in. 
        Keep it to 3 sentences max.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
          temperature: 0.8,
        }
      });

      return response.text || "The collective rhythm is stabilizing. We move forward as one.";
    } catch (error) {
      return "The shared path is unfolding in its own time. We remain present together.";
    }
  }
};
