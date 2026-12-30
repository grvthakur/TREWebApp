import os
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill

OUT = r"D:\Learnings\TRE_English_Academy\public\templates"
os.makedirs(OUT, exist_ok=True)

TEMPLATES = {
    "Question_Bank_Import_Template.xlsx": (
        ["Question_ID", "Subject", "Chapter", "Topic", "Level", "Difficulty", "Question", "Option_A", "Option_B", "Option_C", "Option_D", "Option_E", "Correct_Answer", "Explanation", "Hindi_Explanation", "Source", "Tags"],
        ["SAMPLE-001", "grammar", "Articles", "Definite Article", "6-8,9-10,11-12", "Moderate", "He is ___ honest officer.", "a", "an", "the", "no article", "Not Attempted", "B", "Silent 'h' begins with a vowel sound, so 'an' is used.", "honest में h साइलेंट है, इसलिए an लगेगा।", "Original", "articles,grammar"]
    ),
    "Mock_Test_Import_Template.xlsx": (
        ["Mock_ID", "Mock_Name", "Level", "Section", "Question_Number", "Question_ID", "Question", "Option_A", "Option_B", "Option_C", "Option_D", "Option_E", "Correct_Answer", "Explanation"],
        ["MOCK-CUSTOM-01", "Special Revision Mock", "9-10", "Part-III", 71, "SAMPLE-001", "She is good ___ mathematics.", "in", "at", "on", "for", "Not Attempted", "B", "'Good at' is used for ability in a subject."]
    ),
    "Vocabulary_Import_Template.xlsx": (
        ["Vocab_ID", "Word", "Category", "Part_of_Speech", "Meaning", "Hindi_Meaning", "Synonyms", "Antonyms", "Example_Sentence"],
        ["VOC-SAMPLE-01", "Alacrity", "High-Frequency", "Noun", "Brisk and cheerful readiness", "तत्परता / उत्साह", "eagerness, zeal", "reluctance, apathy", "She accepted the teaching role with alacrity."]
    ),
    "Current_Affairs_Import_Template.xlsx": (
        ["Title", "Category", "Event_Date", "Explanation", "Exam_Relevance", "Source_URL", "Status"],
        ["Bihar Budget 2026-27 Highlights", "Bihar", "2026-02-01", "Total outlay ₹3,47,590 cr; major focus on education.", "High for Part-II GS", "https://prsindia.org/", "draft"]
    ),
    "Daily_Quiz_Import_Template.xlsx": (
        ["Quiz_ID", "Day", "Title", "Question_IDs"],
        ["DQ-91", 91, "Bonus Revision Quiz", "SAMPLE-001,SAMPLE-002"]
    ),
    "Weekly_Test_Import_Template.xlsx": (
        ["Test_ID", "Week", "Title", "Question_IDs"],
        ["WT-13", 13, "Bonus Weekly Sectional", "SAMPLE-001,SAMPLE-002"]
    ),
}

h_fill = PatternFill("solid", fgColor="1B3B6F")
h_font = Font(bold=True, color="FFFFFF")

for fname, (headers, sample) in TEMPLATES.items():
    wb = Workbook()
    ws = wb.active
    ws.append(headers)
    ws.append(sample)
    for c in range(1, len(headers) + 1):
        cell = ws.cell(1, c)
        cell.fill = h_fill
        cell.font = h_font
    wb.save(os.path.join(OUT, fname))
    print("Created template:", fname)
