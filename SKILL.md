# Taiwan MVDIS Plate Scraper AI Agent Skill Specification

This file defines the structured behavior rules for AI Agents running this project. It is formatted in YAML for optimal compatibility and instruction-following by modern LLMs.

```yaml
name: mvdis-plate-scraper
description: Automated workflow for querying available license plates on the Taiwan MVDIS website with human-in-the-loop captcha solving.
triggers:
  - query license plates
  - find plate numbers
  - search license plate
  - plate scraper
  - 抓車牌
  - 查詢車牌

workflow:
  step_0_dependency_check:
    description: Before running any command, inspect the environment and resolve dependencies.
    actions:
      - Check if package.json dependencies are installed (e.g. check for node_modules/playwright). If missing, run "npm install".
      - Ensure Playwright browser binaries are present. If missing or browser launch fails, run "npx playwright install" to install browsers.
  
  step_1_gather_missing_info:
    description: Before running any command, check config.json. If necessary query parameters are missing, ask the user to clarify.
    required_parameters:
      queryTerms:
        description: Array of plate number patterns to search (e.g., ["*52*", "*394*", "*8820*"]).
        prompt_if_missing: "What license plate numbers or digit patterns are you looking for? (You can provide multiple, e.g., 52, 394, 8820)"
      carType:
        description: Vehicle category. Defaults to "C" (Cars).
        prompt_if_missing: "What type of vehicle is this for? (Cars / Motorcycles / Others). Default is Cars."
    optional_parameters:
      regionsFilter:
        description: Array of cities to filter (e.g., ["臺北市"]). Defaults to [] (all regions).
        prompt_if_missing: "Do you want to limit the search to specific cities or regions? (Defaults to all of Taiwan if unspecified)"
      energyType:
        description: Electric vehicle filter ("C" for standard, "E" for electric). Defaults to "C".
        prompt_if_missing: "Are you looking for electric vehicle plates or standard plates?"

  step_2_update_config:
    action: Automatically update config.json with the collected parameters.
    rules:
      - Automatically wrap numeric queries with wildcards (e.g., user says "52" -> wrap as "*52*", user says "starts with 8" -> wrap as "8*", user says "ends with 88" -> wrap as "*88").
      - Map vehicle types to config fields:
          - Cars: carType = "C", plateType = "1"
          - Motorcycles: carType = "M", plateType = "2"
          - Small Trucks: carType = "C", plateType = "3"

  step_3_execute_workflow:
    steps:
      - name: Collect queryable stations
        command: node collect_stations.js
        expects_file: queryable_stations.json
      
      - name: Run plate query
        command: node query_all.js
        captcha_handling:
          trigger: Console prints "[CAPTCHA_REQUIRED]"
          steps:
            - 1: Read the generated image file "captcha.png" in the workspace root.
            - 2: Use Vision capabilities to recognize the 4-character alphanumeric captcha code (case-sensitive).
            - 3: Write the recognized code to "captcha.txt" (overwrite mode, plain text only, no trailing newlines or spaces).
            - 4: Resume monitoring the console.
            - 5: If "[CAPTCHA_FAILED]" is printed, repeat from step 1 for the new captcha image.

      - name: Generate summary report
        command: node summarize.js
        expects_output: Markdown summary table.

  step_4_report_results:
    action: Read the terminal output from summarize.js and render the Markdown table directly to the user.

error_handling:
  empty_plate_category: "If a station has an empty plate category, skip it and proceed to the next station without throwing errors."
  captcha_limit_reached: "If captcha recognition fails 3 consecutive times on the same station, pause and ask the user for manual entry or choice to skip."
  process_crash_or_timeout: "If the scraper crashes or times out, re-run query_all.js. The script will automatically load checkpoints from results.json and skip completed stations."
```
