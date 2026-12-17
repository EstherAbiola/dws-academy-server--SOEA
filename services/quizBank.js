import { Op } from "sequelize";
import Course from "../models/Course.js";
import Module from "../models/Module.js";
import Quiz from "../models/Quiz.js";

/**
 * End-of-module quizzes for the 11 programme modules, written from each module's
 * learning points. Five multiple-choice questions each; learners need 80% to pass
 * (PASS_PERCENTAGE in services/completion.js).
 *
 * `ensureModuleQuizzes()` adds each quiz to the last section of its course, but only
 * where that section has no quiz yet, so a quiz the team has written or edited in the
 * admin is never replaced.
 */

const q = (text, options, correctIndex, explanation) => ({ text, options, correctIndex, explanation, type: "mcq" });

export const QUIZ_BANK = [
  {
    module: 1,
    match: /foundations of the event industry/i,
    title: "Module 1 quiz: Foundations of the Event Industry",
    questions: [
      q("Which of these is the best way to classify an event?", ["By the colour of its decor", "By its purpose, audience, format and scale", "By the day of the week it happens", "By the number of vendors involved"], 1, "Purpose, audience, format and scale decide an event's budget, team, timeline and risk."),
      q("Why does the type of event matter to a planner?", ["It does not matter once the client has paid", "It only changes the guest list", "It shapes the budget, team, timeline and risks", "It only affects the choice of venue"], 2, "Each type of event places different demands on budget, staffing, time and risk."),
      q("What separates a true event professional from someone who simply helps out?", ["Owning expensive equipment", "Working only at large events", "Following professional standards and ethics", "Having a large social media following"], 2, "Professional standards and ethics are what clients, vendors, staff and guests expect."),
      q("A vendor offers you a personal gift to recommend them to your client. What is the professional response?", ["Accept it and recommend them", "Decline it, or declare it, and recommend the vendor who best fits the client", "Accept it without telling anyone", "Ask the vendor for a bigger gift"], 1, "Your recommendation must serve the client, not your own benefit."),
      q("Which statement about the African events industry is true?", ["It has no room for professional careers", "It offers real opportunities alongside challenges, with clear career paths", "Only international companies can succeed in it", "It is limited to weddings"], 1, "The module looks at both the opportunities and the challenges of the industry in Africa."),
    ],
  },
  {
    module: 2,
    match: /event planning and management/i,
    title: "Module 2 quiz: Event Planning and Management",
    questions: [
      q("What is the main purpose of a client consultation?", ["To agree the final price straight away", "To uncover what the client really needs and turn it into a written brief", "To show the client your portfolio", "To book the venue"], 1, "A good consultation ends in a clear brief that everyone can work from."),
      q("Which of these is a fixed cost for an event?", ["Catering charged per guest", "Venue hire at a set price", "Drinks charged per bottle used", "Printed menus charged per guest"], 1, "A fixed cost stays the same whatever the number of guests."),
      q("How should a master timeline be built?", ["Forwards from today, adding tasks as they come up", "Backwards from the event date", "Only in the final week", "By the vendors, without the planner"], 1, "Working back from the event date shows when every task must start."),
      q("What must every vendor contract include?", ["Only the vendor's logo", "The scope of work, price, payment terms and cancellation terms", "The client's home address", "A promise of future work"], 1, "Clear scope, price, payment and cancellation terms protect both sides."),
      q("When should you make contingency plans for an event?", ["After something goes wrong", "Only for outdoor events", "Early in planning, once risks have been identified and ranked", "Never, because they cost too much"], 2, "Spotting and ranking risks early lets you plan for them before event day."),
    ],
  },
  {
    module: 3,
    match: /event design and guest experience/i,
    title: "Module 3 quiz: Event Design and Guest Experience",
    questions: [
      q("Which of these is one of the five design principles in this module?", ["Expense", "Balance", "Speed", "Volume"], 1, "The five principles are balance, proportion, emphasis, rhythm and unity."),
      q("In the 60-30-10 colour rule, what is the 10% for?", ["The main colour of the room", "The supporting colour", "An accent colour", "The colour of the floor"], 2, "60% is the dominant colour, 30% the supporting colour and 10% the accent."),
      q("Why does guest flow matter when planning a floor layout?", ["It decides the price of the venue", "It prevents bottlenecks and keeps sightlines clear", "It only matters for concerts", "It reduces the number of guests"], 1, "Good flow moves guests easily and lets them see what matters."),
      q("What is guest journey mapping?", ["Giving guests directions to the venue", "Mapping every step a guest takes, to design memorable moments and remove friction", "Drawing the venue's fire exits", "Planning the seating chart only"], 1, "Mapping the whole journey shows where to delight guests and where things go wrong."),
      q("What is a mood board for?", ["Recording the client's complaints", "Showing the design idea so the client can approve it and vendors can follow it", "Listing the guests' moods", "Tracking the budget"], 1, "A clear mood board turns vague ideas into a brief every vendor can follow."),
    ],
  },
  {
    module: 4,
    match: /event operations and production/i,
    title: "Module 4 quiz: Event Operations and Production",
    questions: [
      q("What is the first step in production planning?", ["Booking the band", "Turning the event design into a list of technical requirements", "Printing the programme", "Sending invitations"], 1, "Your design decides what power, rigging, sound and lighting you need."),
      q("Why should you check what a venue can support before you commit to a design?", ["Venues charge more for questions", "The venue may not have the power, access or rigging the design needs", "It is a legal requirement in every country", "It is not necessary"], 1, "A design is only as good as what the venue can actually support."),
      q("What is a run of show?", ["A list of the guests' names", "A minute-by-minute plan of the event, with every cue", "The vendors' invoices", "The final budget report"], 1, "The run of show keeps everyone on the same timing and cues."),
      q("When should the final walkthrough happen?", ["The week before the event", "After the guests have left", "Before the doors open on event day", "It is optional"], 2, "A final walkthrough catches problems while there is still time to fix them."),
      q("What should happen at breakdown, after the event?", ["Everyone leaves at once", "Vendors are signed off, the budget is reconciled and lessons are captured", "The planner sends the final invoice only", "Nothing; the event is over"], 1, "A good wrap-up protects your money, your vendor relationships and your next event."),
    ],
  },
  {
    module: 5,
    match: /eventpreneur/i,
    title: "Module 5 quiz: The Eventpreneur",
    questions: [
      q("What is a niche?", ["Any event a client will pay for", "A focused area where your strengths meet real demand", "A discount for new clients", "A type of business registration"], 1, "A clear niche helps the right clients find and choose you."),
      q("What does a positioning statement tell clients?", ["Your opening hours", "Who you serve and why you are different", "Your full price list", "Where your office is"], 1, "Positioning makes it easy for clients to understand why they should choose you."),
      q("What is the best way to respond when a client says your price is too high?", ["Cut your price straight away", "Explain the value of what is included, or offer a smaller package", "Refuse to speak to them again", "Copy a competitor's price"], 1, "Defend your price with value and packages instead of discounting."),
      q("How can you build a portfolio that wins trust with only a few events behind you?", ["Use other planners' photos", "Show your few events well, with clear photos, results and client feedback", "Wait until you have done 50 events", "Leave the portfolio empty"], 1, "Honest, well-presented work builds trust, however few events you have done."),
      q("Why does an event business need contracts, tools and simple systems?", ["To impress competitors", "So the business does not run on memory, and you are protected", "Because clients will not pay without software", "They are only for large companies"], 1, "Systems make your business reliable and let it grow beyond you."),
    ],
  },
  {
    module: 6,
    match: /business strategy and operations/i,
    title: "Module 6 quiz: Business Strategy and Operations",
    questions: [
      q("What is the difference between strategy and operations?", ["There is no difference", "Strategy sets where the business is going; operations is the day-to-day work of getting there", "Strategy is only for large companies", "Operations is only about money"], 1, "You need both: a direction, and the daily work that moves you towards it."),
      q("What does SWOT stand for?", ["Sales, Work, Orders, Targets", "Strengths, Weaknesses, Opportunities, Threats", "Staff, Wages, Overheads, Tax", "Strategy, Workflow, Operations, Teams"], 1, "A SWOT analysis looks at what is inside and outside your business."),
      q("What is an operational bottleneck?", ["A busy season", "The point in your process that limits how much work you can take on", "A difficult client", "A type of event decoration"], 1, "Finding the bottleneck shows where to invest so you do not overcommit."),
      q("When is it time to make your first hire?", ["As soon as you register the business", "When there is regular work you cannot do well yourself and can afford to pay for", "Only when a friend needs a job", "Never; do everything yourself"], 1, "Hire for a clear, regular need that the business can pay for."),
      q("Why should an event business compete on value, not just price?", ["Because low prices are illegal", "Competing only on price shrinks your profit and attracts the wrong clients", "Clients never compare prices", "Value does not matter to clients"], 1, "Value lets you charge fairly and keep the clients who appreciate your work."),
    ],
  },
  {
    module: 7,
    match: /finance,? pricing and legal/i,
    title: "Module 7 quiz: Finance, Pricing and Legal Compliance",
    questions: [
      q("Why should business money and personal money be kept separate?", ["The bank requires two accounts", "So you can see how the business is really doing, and keep clean records for tax", "It earns more interest", "It does not matter"], 1, "Mixing the two hides whether the business is making money."),
      q("What is the difference between profit and cash in hand?", ["They are the same thing", "Profit is what you earned on paper; cash is the money you actually have available now", "Cash is always higher than profit", "Profit only counts after tax"], 1, "A profitable business can still run out of cash if clients pay late."),
      q("What is the best way to protect your cash flow on a big event?", ["Pay all vendors upfront from your own money", "Agree a payment schedule with a deposit before work begins", "Ask for payment only after the event", "Avoid written invoices"], 1, "Deposits and staged payments keep money coming in as costs go out."),
      q("What should you do when you are unsure about your tax obligations?", ["Ignore them until someone asks", "Get professional advice", "Copy what a friend does", "Stop issuing invoices"], 1, "Rules vary, so get advice from a qualified professional."),
      q("How do insurance and well-written contracts help an event business?", ["They guarantee more clients", "They limit your liability and protect the business when something goes wrong", "They replace the need for planning", "They are only for venues"], 1, "Contracts and insurance protect you from costs you cannot control."),
    ],
  },
  {
    module: 8,
    match: /marketing,? sales and client acquisition/i,
    title: "Module 8 quiz: Marketing, Sales and Client Acquisition",
    questions: [
      q("Why should you build an annual marketing calendar?", ["To post every hour", "To get ahead of your busy seasons instead of posting when you remember", "Because social media requires it", "To replace sales conversations"], 1, "Planning ahead means your marketing is working before the busy season arrives."),
      q("How should you choose which social media platforms to use?", ["Use every platform at once", "Choose the ones where your ideal clients spend their time", "Use whichever is newest", "Choose the one your friends use"], 1, "Focus on the platforms that reach the clients you want."),
      q("What helps most to build credibility and get featured in the media?", ["Paying for followers", "Content, case studies and PR that show real results", "Posting the same photo every day", "Avoiding the press"], 1, "Real stories and results earn trust and attention."),
      q("What is a sales pipeline?", ["A list of vendors", "A way of tracking every enquiry until it becomes a booking", "A type of event décor", "Your bank statement"], 1, "Tracking each lead makes sure no enquiry is forgotten."),
      q("Why should you market to past clients?", ["It costs more than finding new clients", "They already trust you and can book again or refer others", "They will not reply", "It is not allowed"], 1, "Past clients are often your easiest source of new bookings and referrals."),
    ],
  },
  {
    module: 9,
    match: /leadership/i,
    title: "Module 9 quiz: Leadership, Emotional Intelligence and Teams",
    questions: [
      q("What does emotional intelligence help you do under pressure?", ["Avoid all difficult conversations", "Choose your response instead of reacting", "Hide your emotions completely", "Make decisions faster without thinking"], 1, "Emotional intelligence gives you the space to respond calmly."),
      q("Which approach to leadership works best on event teams?", ["Using one fixed style with everyone", "Adapting your style to each team member and each moment", "Leaving the team to manage itself", "Leading only by giving orders"], 1, "Different people and moments need different kinds of leadership."),
      q("What is the best way to resolve a conflict between two team members?", ["Ignore it until the event is over", "Find out what each person really needs and work towards a solution", "Take the side of the more senior person", "Send both of them home"], 1, "Understanding the real need behind each position leads to lasting solutions."),
      q("Which of these is an early sign of fatigue in your team?", ["Laughing during breaks", "More mistakes and shorter tempers than usual", "Asking questions", "Arriving early"], 1, "Spotting fatigue early lets you step in before it causes problems."),
      q("Which of these helps prevent burnout in an events career?", ["Working through every weekend", "Building rest, boundaries and support into your routine", "Taking on every job offered", "Ignoring stress until the season ends"], 1, "Resilience comes from habits that protect your energy over time."),
    ],
  },
  {
    module: 10,
    match: /technology,? ai and productivity/i,
    title: "Module 10 quiz: Technology, AI and Productivity Tools",
    questions: [
      q("What should guide your choice of event software?", ["The most expensive option", "Tools that fit the size of your business and work well together", "Whatever your competitor uses", "The tool with the most features"], 1, "The right tool fits your business and connects to your other tools."),
      q("Which statement about AI tools in event planning is true?", ["They can replace the planner completely", "They can speed up planning and design, but their work still needs your checking", "They are always accurate", "They cannot be used for events"], 1, "AI saves time, but you remain responsible for the quality of the work."),
      q("How do shared documents and team communication tools help on event day?", ["They make the event more expensive", "They cut confusion because everyone works from the same information", "They replace the run of show", "They are only for large teams"], 1, "One shared source of truth keeps the whole team aligned."),
      q("Which task is a good candidate for automation?", ["A personal thank-you call to a key client", "Sending the same payment reminder to every client", "Designing a new concept", "Resolving a complaint"], 1, "Automate repetitive admin, and keep the personal touch where clients value it."),
      q("Why should an event business collect simple data?", ["To fill up storage", "To make better business decisions", "Because clients ask for spreadsheets", "It is not useful"], 1, "Even simple numbers show what is working and what is not."),
    ],
  },
  {
    module: 11,
    match: /photography|videography|content creation/i,
    title: "Module 11 quiz: Photography, Videography and Content Creation",
    questions: [
      q("What should you prepare before photographing or filming an event?", ["Nothing; just start shooting", "A clear goal, content pillars, a shot list and the right permissions", "A new camera", "A list of filters"], 1, "Planning makes sure you capture the moments that tell your story."),
      q("Which of these improves event photography the most?", ["Always using the camera flash", "Working with the available light and good composition", "Taking photos only from far away", "Zooming in as much as possible"], 1, "Light and composition matter more than expensive equipment."),
      q("What matters most when filming a short testimonial?", ["Background music", "Clean audio and a steady shot", "Using every camera angle", "Recording for a long time"], 1, "People will forgive simple visuals, but not poor sound."),
      q("Why should you organise and back up your files after every event?", ["To use more storage", "So you never lose work and can deliver to clients on time", "Because clients ask to see your hard drive", "It is not necessary"], 1, "Good file habits protect your work and your reputation."),
      q("How can one event become a month of marketing?", ["Post every photo on the same day", "Plan a four-week content calendar with hooks and captions that bring enquiries", "Wait for the client to post first", "Only post the best photo"], 1, "Spreading your content over weeks keeps you visible and brings in enquiries."),
    ],
  },
];

/**
 * Adds each module's quiz to the last section of its course, where that section has
 * no quiz yet. Courses are found by their programme module number, or by title.
 * Returns the titles of the quizzes added.
 */
export async function ensureModuleQuizzes() {
  const added = [];
  for (const entry of QUIZ_BANK) {
    const course =
      (await Course.findOne({ where: { programmeModule: entry.module }, order: [["createdAt", "ASC"]] })) ||
      (await Course.findOne({
        where: { title: { [Op.iRegexp]: entry.match.source } },
        order: [["createdAt", "ASC"]],
      }));
    if (!course) continue;
    const sections = await Module.findAll({
      where: { courseId: course.id },
      order: [["order", "DESC"], ["createdAt", "DESC"]],
    });
    if (!sections.length) continue;
    const existing = await Quiz.count({ where: { moduleId: sections.map((s) => s.id) } });
    if (existing) continue;
    await Quiz.create({
      moduleId: sections[0].id,
      title: entry.title,
      description: "Answer five questions to check what you have learned. You need 80% to pass, and you can try again.",
      questions: entry.questions.map((question, i) => ({ ...question, _id: `m${entry.module}-q${i + 1}` })),
    });
    added.push(entry.title);
  }
  return added;
}
