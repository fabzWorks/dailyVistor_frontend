# Smart Visitor Management UI

- Preserve the existing compact iOS-style mobile layout, role colors, rounded cards, and soft shadows.
- Resident actions use blue; visitor/provider actions use teal; destructive or out-of-station actions use red.
- Alternates are existing authenticated users, never free-text contacts. Discovery lists are ordered by distance and must show request state.
- An alternate becomes selectable only after a mutual request is accepted.
- Incoming alternate requests appear in the Notifications screen, where the recipient can accept or reject them; Profile only shows accepted alternates.
- Out of Station service choices stay on one screen: selecting **Alternate** reveals an inline dropdown with **Not selected** as the default.
- Resident Out of Station service choices use one dropdown with **Self**, **Don’t take**, and **Neighbour**. Choosing Neighbour opens a compact neighbour picker followed by a compact choice between full delivery and split delivery; split mode supports two accepted neighbours and adjusts Milk, Ghee, and Butter in 0.5 kg steps without exceeding the available quantity.
- Keep tap targets at least 40px high and use short, explicit labels suitable for mobile.
- Every visitor service time slot requires a visitor-written shift name. Visitor Home shows these named shifts below Current Task, and tapping one opens its complete stop-by-stop timeline.

<!--

System Guidelines

Use this file to provide the AI with rules and guidelines you want it to follow.
This template outlines a few examples of things you can add. You can add your own sections and format it to suit your needs

TIP: More context isn't always better. It can confuse the LLM. Try and add the most important rules you need

# General guidelines

Any general rules you want the AI to follow.
For example:

* Only use absolute positioning when necessary. Opt for responsive and well structured layouts that use flexbox and grid by default
* Refactor code as you go to keep code clean
* Keep file sizes small and put helper functions and components in their own files.

--------------

# Design system guidelines
Rules for how the AI should make generations look like your company's design system

Additionally, if you select a design system to use in the prompt box, you can reference
your design system's components, tokens, variables and components.
For example:

* Use a base font-size of 14px
* Date formats should always be in the format “Jun 10”
* The bottom toolbar should only ever have a maximum of 4 items
* Never use the floating action button with the bottom toolbar
* Chips should always come in sets of 3 or more
* Don't use a dropdown if there are 2 or fewer options

You can also create sub sections and add more specific details
For example:


## Button
The Button component is a fundamental interactive element in our design system, designed to trigger actions or navigate
users through the application. It provides visual feedback and clear affordances to enhance user experience.

### Usage
Buttons should be used for important actions that users need to take, such as form submissions, confirming choices,
or initiating processes. They communicate interactivity and should have clear, action-oriented labels.

### Variants
* Primary Button
  * Purpose : Used for the main action in a section or page
  * Visual Style : Bold, filled with the primary brand color
  * Usage : One primary button per section to guide users toward the most important action
* Secondary Button
  * Purpose : Used for alternative or supporting actions
  * Visual Style : Outlined with the primary color, transparent background
  * Usage : Can appear alongside a primary button for less important actions
* Tertiary Button
  * Purpose : Used for the least important actions
  * Visual Style : Text-only with no border, using primary color
  * Usage : For actions that should be available but not emphasized
-->
