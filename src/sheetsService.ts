export interface TransactionRecord {
  timestamp: string;
  customerName: string;
  weight: number;
  currentShares: number;
  rawShareDeduction: number;
  adjustedShares: number;
  standardizedWeight: number;
  gramPrice: number;
  initialValue: number;
  analysisDeduction: number;
  actualValue: number;
  pureGoldWeight: number;
}

const SHEET_TITLE = "سجل تسويات ومعاملات الذهب - Pyramids Gold";

const HEADERS = [
  "التاريخ والوقت",
  "اسم العميل",
  "الوزن المسلم الإجمالي (جرام)",
  "عيار القطعة (سهم)",
  "خصم عيار السهم الأصلي (سهم)",
  "العيار الصافي (سهم)",
  "الوزن المكافئ المستهدف عيار 21 (جرام)",
  "سعر جرام عيار 21 المعتمد (ج.م)",
  "القيمة الإجمالية قبل الخصم (ج.م)",
  "خصم مبلغ التحليل (ج.م)",
  "النقدية الفعلية للتسوية والمقاصة (ج.م)",
  "وزن الذهب الخالص عيار 24 (جرام)"
];

/**
 * Searches for an existing "سجل تسويات ومعاملات الذهب - Pyramids Gold" spreadsheet in Drive.
 * If not found, creates a new one with beautiful header columns.
 */
export async function findOrCreateSpreadsheet(accessToken: string): Promise<string> {
  // 1. Search for existing spreadsheet in Drive
  const query = encodeURIComponent(`name='${SHEET_TITLE}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`);
  const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)`;
  
  try {
    const searchRes = await fetch(searchUrl, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    
    if (!searchRes.ok) {
      throw new Error(`Drive search failed: ${searchRes.statusText}`);
    }
    
    const searchData = await searchRes.json();
    if (searchData.files && searchData.files.length > 0) {
      console.log("Found existing spreadsheet ID:", searchData.files[0].id);
      return searchData.files[0].id;
    }
    
    // 2. Create a new Spreadsheet if not found
    console.log("Creating new spreadsheet on Google Sheets...");
    const createUrl = "https://sheets.googleapis.com/v4/spreadsheets";
    const createRes = await fetch(createUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        properties: {
          title: SHEET_TITLE
        }
      })
    });
    
    if (!createRes.ok) {
      throw new Error(`Spreadsheet creation failed: ${createRes.statusText}`);
    }
    
    const sheetData = await createRes.json();
    const spreadsheetId = sheetData.spreadsheetId;
    const sheetName = sheetData.sheets && sheetData.sheets[0] ? sheetData.sheets[0].properties.title : "Sheet1";
    
    // 3. Populate header columns
    console.log("Populating headers on sheet:", sheetName);
    const populateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetName)}!A1:L1?valueInputOption=USER_ENTERED`;
    const populateRes = await fetch(populateUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        values: [HEADERS]
      })
    });
    
    if (!populateRes.ok) {
      console.warn("Failed to write sheet headers:", populateRes.statusText);
    }
    
    // 4. Stylize header row for professional look
    try {
      const formatUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`;
      await fetch(formatUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          requests: [
            // Bold & format header cells
            {
              repeatCell: {
                range: {
                  sheetId: sheetData.sheets[0].properties.sheetId,
                  startRowIndex: 0,
                  endRowIndex: 1,
                  startColumnIndex: 0,
                  endColumnIndex: HEADERS.length
                },
                cell: {
                  userEnteredFormat: {
                    backgroundColor: { red: 0.08, green: 0.10, blue: 0.16 }, // Deep Slate color #161A25
                    textFormat: {
                      foregroundColor: { red: 0.98, green: 0.75, blue: 0.23 }, // Amber/Gold #FBBF24
                      bold: true,
                      fontSize: 11
                    },
                    horizontalAlignment: "CENTER",
                    borders: {
                      bottom: { style: "SOLID_MEDIUM", color: { red: 0.98, green: 0.75, blue: 0.23 } }
                    }
                  }
                },
                fields: "userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,borders)"
              }
            }
          ]
        })
      });
    } catch (fmtErr) {
      console.warn("Formatting header failed, proceeding with standard headers:", fmtErr);
    }

    return spreadsheetId;
  } catch (error) {
    console.error("findOrCreateSpreadsheet error:", error);
    throw error;
  }
}

/**
 * Appends a gold equivalence record to the google spreadsheet.
 */
export async function appendTransactionToSheet(
  accessToken: string,
  spreadsheetId: string,
  record: TransactionRecord
): Promise<boolean> {
  try {
    // 1. Get first sheet name
    const metaUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets(properties(title))`;
    const metaRes = await fetch(metaUrl, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    
    let sheetName = "Sheet1";
    if (metaRes.ok) {
      const metaData = await metaRes.json();
      if (metaData.sheets && metaData.sheets[0]) {
        sheetName = metaData.sheets[0].properties.title;
      }
    }

    // 2. Append row to this sheet
    const appendUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetName)}!A:L:append?valueInputOption=USER_ENTERED`;
    
    const rowValues = [
      record.timestamp,
      record.customerName,
      record.weight,
      record.currentShares,
      record.rawShareDeduction,
      record.adjustedShares,
      record.standardizedWeight,
      record.gramPrice,
      record.initialValue,
      record.analysisDeduction,
      record.actualValue,
      record.pureGoldWeight
    ];

    const appendRes = await fetch(appendUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        values: [rowValues]
      })
    });

    if (!appendRes.ok) {
      throw new Error(`Failed to append row: ${appendRes.statusText}`);
    }

    return true;
  } catch (error) {
    console.error("appendTransactionToSheet error:", error);
    throw error;
  }
}

/**
 * Fetches rows from Google Spreadsheet and maps them to TransactionRecord objects.
 */
export async function fetchTransactionsFromSheet(
  accessToken: string,
  spreadsheetId: string
): Promise<TransactionRecord[]> {
  try {
    // Get sheets meta to know first sheet name
    const metaUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets(properties(title))`;
    const metaRes = await fetch(metaUrl, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    
    let sheetName = "Sheet1";
    if (metaRes.ok) {
      const metaData = await metaRes.json();
      if (metaData.sheets && metaData.sheets[0]) {
        sheetName = metaData.sheets[0].properties.title;
      }
    }

    // Load data starting from row 2 (skipping header)
    const readUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetName)}!A2:L1000`;
    const readRes = await fetch(readUrl, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    
    if (!readRes.ok) {
      throw new Error(`Fetch sheet data failed: ${readRes.statusText}`);
    }
    
    const readData = await readRes.json();
    if (!readData.values || readData.values.length === 0) {
      return [];
    }

    // Map rows to objects
    return readData.values.map((row: any[]): TransactionRecord => {
      return {
        timestamp: row[0] || "",
        customerName: row[1] || "عميل غير معروف",
        weight: parseFloat(row[2]) || 0,
        currentShares: parseInt(row[3]) || 0,
        rawShareDeduction: parseInt(row[4]) || 0,
        adjustedShares: parseInt(row[5]) || 0,
        standardizedWeight: parseFloat(row[6]) || 0,
        gramPrice: parseFloat(row[7]) || 0,
        initialValue: parseFloat(row[8]) || 0,
        analysisDeduction: parseFloat(row[9]) || 0,
        actualValue: parseFloat(row[10]) || 0,
        pureGoldWeight: parseFloat(row[11]) || 0
      };
    }).reverse(); // Latest transaction first
  } catch (error) {
    console.error("fetchTransactionsFromSheet error:", error);
    throw error;
  }
}
