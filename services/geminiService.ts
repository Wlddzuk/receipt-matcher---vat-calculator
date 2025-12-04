import { GoogleGenAI, Type } from "@google/genai";

const parseReceiptData = async (rawLines: string[]): Promise<any[]> => {
  if (!process.env.API_KEY) {
    console.warn("No API Key provided, returning mock parse.");
    // Fallback simple parsing for specific format: name { item : price }
    return rawLines.map(line => {
        // Mock regex parser for "name { item : cost }"
        // Check for "Paid" keyword in the text
        const isPaid = line.toLowerCase().includes("paid");
        const match = line.match(/^([^{]+)\{\s*([^:]+)\s*:\s*[£$]?([\d.]+).*?\}$/);
        
        if (match) {
            return {
                originalName: match[1].trim(),
                itemDescription: match[2].trim(),
                quantity: 1,
                cost: parseFloat(match[3]),
                isPaid: isPaid
            };
        }
        return {
            originalName: "Unknown",
            quantity: 1,
            itemDescription: line,
            cost: 0,
            isPaid: false
        };
    });
  }

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  // Batch process lines to avoid hitting token limits too fast
  const prompt = `
    You are a specific receipt parsing engine. Parse the following lines extracted from an Excel sheet.
    
    The format of the lines is usually: "Name { ItemName : Cost }"
    Example: "walid { peroni : £1.50 }"
    Example Paid: "Jurga { wine : £10.00 Paid }"

    Task:
    1. Extract the **originalName** (the text before the curly bracket).
    2. Extract the **itemDescription** (the text inside the bracket before the colon).
    3. Extract the **cost** (the number after the colon, ignore currency symbols like £).
    4. Assume **quantity** is 1 unless the item description explicitly states otherwise (e.g., "2x beers").
    5. **isPaid**: Set to TRUE if the text inside the curly brackets (or near the cost) contains the word "paid" (case-insensitive). Otherwise FALSE.

    Lines to parse:
    ${JSON.stringify(rawLines)}
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              originalName: { type: Type.STRING },
              itemDescription: { type: Type.STRING },
              quantity: { type: Type.NUMBER },
              cost: { type: Type.NUMBER },
              isPaid: { type: Type.BOOLEAN },
            },
            required: ["originalName", "quantity", "cost"]
          },
        },
      },
    });

    const text = response.text;
    if (!text) return [];
    return JSON.parse(text);
  } catch (error) {
    console.error("Gemini Parsing Error:", error);
    throw error;
  }
};

export { parseReceiptData };