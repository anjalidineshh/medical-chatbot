import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function parseExpense(text: string) {
  const prompt = `Extract structured expense or income data from this sentence: "${text}". 
  Current date is ${new Date().toISOString()}.
  Available categories: Food, Transport, Study Materials, Shopping, Entertainment, Income, Other.
  If it's an income (salary, allowance, gift received), set type to 'income'. Otherwise 'expense'.
  Return JSON.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          amount: { type: Type.NUMBER },
          category: { type: Type.STRING },
          type: { type: Type.STRING, enum: ['expense', 'income'] },
          date: { type: Type.STRING, description: "ISO 8601 date string" },
          paymentMethod: { type: Type.STRING, description: "e.g. Cash, Card, UPI" },
          isRecurring: { type: Type.BOOLEAN },
          notes: { type: Type.STRING }
        },
        required: ["amount", "category", "date", "type"]
      }
    }
  });

  return JSON.parse(response.text || "{}");
}

export async function getSpendingInsights(expenses: any[], budget: number) {
  const prompt = `User's monthly budget: ${budget}.
  Expenses: ${JSON.stringify(expenses)}.
  Analyze spending patterns, detect overspending, and provide 3 personalized saving tips for a student.
  Return JSON.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          categoryPercentages: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                category: { type: Type.STRING },
                percentage: { type: Type.NUMBER }
              }
            }
          },
          overspendingAlerts: { type: Type.ARRAY, items: { type: Type.STRING } },
          savingTips: { type: Type.ARRAY, items: { type: Type.STRING } }
        }
      }
    }
  });

  return JSON.parse(response.text || "{}");
}

export async function predictNextMonthExpenses(expenses: any[], budget: number) {
  const prompt = `Based on these past expenses: ${JSON.stringify(expenses)} and a monthly budget of ${budget}, 
  predict the total expenses for next month. 
  Consider recurring patterns if visible.
  Return JSON with a predicted total and a brief reasoning.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          predictedTotal: { type: Type.NUMBER },
          reasoning: { type: Type.STRING }
        },
        required: ["predictedTotal", "reasoning"]
      }
    }
  });

  return JSON.parse(response.text || "{}");
}

export async function chatWithAssistant(query: string, expenses: any[]) {
  const prompt = `You are "Your AI Assistant", a friendly financial mentor for students. 
  Answer the user's query based on their expense data: ${JSON.stringify(expenses)}.
  Keep it concise, friendly, and actionable.
  Query: "${query}"`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt
  });

  return response.text;
}
