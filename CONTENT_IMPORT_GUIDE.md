# Content Import Guide — TRE English Academy V2

Download ready-to-use Excel templates from `public/templates/` (or directly inside **Admin CMS → Excel / CSV Import**):

| Template File | Required / Key Columns |
|---|---|
| `Question_Bank_Import_Template.xlsx` | `Question_ID`, `Subject`, `Chapter`, `Topic`, `Level`, `Difficulty`, `Question`, `Option_A..E`, `Correct_Answer`, `Explanation`, `Hindi_Explanation`, `Source`, `Tags` |
| `Mock_Test_Import_Template.xlsx` | `Mock_ID`, `Mock_Name`, `Level`, `Section`, `Question_Number`, `Question_ID`, `Question`, `Option_A..E`, `Correct_Answer`, `Explanation` |
| `Vocabulary_Import_Template.xlsx` | `Vocab_ID`, `Word`, `Category`, `Part_of_Speech`, `Meaning`, `Hindi_Meaning`, `Synonyms`, `Antonyms`, `Example_Sentence` |
| `Current_Affairs_Import_Template.xlsx` | `Title`, `Category`, `Event_Date`, `Explanation`, `Exam_Relevance`, `Source_URL`, `Status` |
| `Daily_Quiz_Import_Template.xlsx` | `Quiz_ID`, `Day`, `Title`, `Question_IDs` |
| `Weekly_Test_Import_Template.xlsx` | `Test_ID`, `Week`, `Title`, `Question_IDs` |

## Validation Rules
- Every question must have non-empty text, all four options (`A–D`), **no duplicate options**, and a valid answer key (`A–E`).
- Duplicate question stems within an uploaded file are flagged with exact row numbers.
- Unicode Hindi (Devanagari) is fully supported in `.xlsx`, `.csv` (UTF-8), and `.json`.
- Valid rows import as **Draft** first so you can review before publishing.
