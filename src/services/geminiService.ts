import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function analyzeWorkerPerformance(checks: any[], reports: any[]) {
  const prompt = `
    بصفتك خبير في إدارة الفنادق والمحطات، قم بتحليل البيانات التالية لعمال الاستقبال (Reception) في محطة مدربة.
    البيانات تشمل عمليات فحص الغرف والتقارير المقدمة من المقيمين.
    
    عمليات الفحص:
    ${JSON.stringify(checks)}
    
    التقارير:
    ${JSON.stringify(reports)}
    
    المطلوب:
    1. تقييم أداء كل عامل استقبال بناءً على عدد الفحوصات وجودة الملاحظات.
    2. تحديد الغرف التي تعاني من مشاكل متكررة أو سرقات.
    3. تقديم نصائح لتحسين الرقابة ومنع السرقات.
    4. إعطاء تقرير ملخص باللغة العربية.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      contents: prompt,
    });
    return response.text;
  } catch (error) {
    console.error("AI Analysis Error:", error);
    return "عذراً، تعذر تحليل البيانات في الوقت الحالي.";
  }
}
