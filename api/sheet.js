const SHEET_API_URL =
  "https://script.google.com/macros/s/AKfycbxUnIg79asOSAKjOEmvHe1QNWgVBiq7i-QL5HHTy9ie6DRDy8-A-a14S6RboIbdeZf6FA/exec";

export default async function handler(req, res) {
  try {
    const response = await fetch(SHEET_API_URL);

    if (!response.ok) {
      throw new Error(`Google Sheet API failed: ${response.status}`);
    }

    const data = await response.json();

    res.setHeader("Access-Control-Allow-Origin", "*");
    res.status(200).json(data);
  } catch (error) {
    res.status(500).json({
      error: error.message || "Failed to load Google Sheet data",
    });
  }
}