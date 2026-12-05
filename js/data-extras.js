// Regions in the order the class learns them, with the colors used on the tests.
window.REGIONS = [
  { id: "ne", name: "New England", alt: [], label: "New England", color: "#5ec4d6", colorName: "Light blue / Teal" },
  { id: "ma", name: "Middle Atlantic", alt: ["Mid-Atlantic"], label: "Mid-Atlantic / Middle Atlantic", color: "#2453d6", colorName: "Dark blue / Royal blue" },
  { id: "so", name: "South", alt: ["Southeast", "Southern"], label: "Southeast / Southern", color: "#e23b3b", colorName: "Red" },
  { id: "mw", name: "Midwest", alt: ["Middle West", "Midwest & Great Plains"], label: "Midwest / Middle West", color: "#a8cf38", colorName: "Lime / Light green" },
  { id: "sw", name: "Southwest", alt: [], label: "Southwest", color: "#f0952c", colorName: "Orange" },
  { id: "mt", name: "Mountain", alt: ["Mountains", "Mountain West"], label: "Mountain / Mountain West", color: "#2f9e4a", colorName: "Dark green" },
  { id: "pa", name: "Pacific", alt: ["Pacific West"], label: "Pacific / Pacific West", color: "#8e3cc4", colorName: "Purple" }
];

// Upcoming tests. Edit here if dates change.
// Starting test dates for the home-screen banner (YYYY-MM-DD): none, so new players see no banner.
// Grown-ups add dates (or turn the banner off) in the ⚙️ menu; that's saved for each player.
// Example: { show: true, regions: { pa: "2030-05-01" }, final: "2030-05-15" }
window.TEST_DATES = { show: true, regions: {}, final: "" };

// Made-up answers, like the fake choices on her tests ("Land of Long", "Mizonesia").
window.FAKE_CAPITALS = ["Land of Long", "Mizonesia", "Tokarchiktowne", "Maple Junction", "Silverbrook", "Fort Bramble", "Pinewood Falls", "Sunnyvale"];
window.FAKE_STATES = ["East Dakota", "West Carolina", "North Texas", "South Oregon", "New Montana", "Longland"];

// Extra-point questions (bonus only — never count toward a test score).
// From the teacher's study map (172015) and test extra credit (161547, 173024).
window.EXTRA_QUESTIONS = [
  { q: "True or false: There are 50 states in the CONTINENTAL United States.", choices: ["True", "False"], answer: "False",
    why: "The continental U.S. has 48 states. Alaska and Hawaii are not connected to the other 48." },
  { q: "How many states are in the continental United States (the ones that touch each other)?", choices: ["48", "50", "52", "46"], answer: "48",
    why: "48 states touch each other. Add Alaska and Hawaii to get 50." },
  { q: "Which two states do NOT touch any other state?", choices: ["Alaska and Hawaii", "Texas and Florida", "Maine and Washington", "California and Oregon"], answer: "Alaska and Hawaii",
    why: "Alaska is next to Canada and Hawaii is islands in the Pacific Ocean." },
  { q: "What is the LARGEST state?", choices: ["Alaska", "Texas", "California", "Montana"], answer: "Alaska",
    why: "Alaska is the biggest state – more than twice the size of Texas!" },
  { q: "What is the SMALLEST state?", choices: ["Rhode Island", "Delaware", "Connecticut", "New Jersey"], answer: "Rhode Island",
    why: "Rhode Island is the smallest state." },
  { q: "Which ocean is along the coast of California, Oregon, and Washington?", choices: ["Pacific Ocean", "Atlantic Ocean", "Arctic Ocean", "Indian Ocean"], answer: "Pacific Ocean",
    why: "The Pacific Ocean is on the West Coast. That's why it's the Pacific region!" },
  { q: "Which ocean is along the East Coast (Maine down to Florida)?", choices: ["Atlantic Ocean", "Pacific Ocean", "Arctic Ocean", "Indian Ocean"], answer: "Atlantic Ocean",
    why: "The Atlantic Ocean is on the East Coast." },
  { q: "Which body of water is south of Texas, Louisiana, Mississippi, Alabama, and Florida?", choices: ["Gulf of Mexico", "Lake Superior", "Pacific Ocean", "Hudson Bay"], answer: "Gulf of Mexico",
    why: "The Gulf of Mexico is along the southern coast (that's the name on your study map)." },
  { q: "Which of these is one of the five Great Lakes?", choices: ["Lake Erie", "Lake Tahoe", "Great Salt Lake", "Lake Champlain"], answer: "Lake Erie",
    why: "Remember HOMES: Huron, Ontario, Michigan, Erie, Superior." },
  { q: "Which Great Lake is completely inside the United States?", choices: ["Lake Michigan", "Lake Superior", "Lake Erie", "Lake Ontario"], answer: "Lake Michigan",
    why: "Lake Michigan is the only Great Lake that doesn't touch Canada." },
  { q: "Which big river runs from Minnesota all the way down to the Gulf of Mexico?", choices: ["Mississippi River", "Colorado River", "Hudson River", "Rio Grande"], answer: "Mississippi River",
    why: "The Mississippi River runs north to south through the middle of the country." },
  { q: "Is Washington, D.C. a state?", choices: ["No", "Yes"], answer: "No",
    why: "Washington, D.C. is the nation's capital, but it is NOT a state. On your map it's #11." },
  { q: "Florida is in which direction from Maine?", choices: ["South", "North", "East", "West"], answer: "South",
    why: "Maine is at the top right (northeast); Florida is far south." },
  { q: "California is in which direction from New York?", choices: ["West", "East", "North", "South"], answer: "West",
    why: "California is on the West Coast; New York is in the East." },
  { q: "Which great lake name helps you remember all five? HOMES stands for Huron, Ontario, Michigan, Erie, and…", choices: ["Superior", "Salt", "Seneca", "Shasta"], answer: "Superior",
    why: "HOMES = Huron, Ontario, Michigan, Erie, Superior." }
];
