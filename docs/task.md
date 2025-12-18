# Zingage Integration Engineer - Take Home

## **Overview**

Zingage builds automation for home-based care. Our AI agents coordinate caregivers, resolve operational issues, and update EMRs in real time. Because every customer uses a different EMR system — each with its own quirks, schemas, and network patterns — our ability to reliably **read and write to legacy systems** is central to how well the product works.

This exercise gives you a small but representative version of what our integration engineers face every week.

You will reverse-engineer a real EMR interaction, design a small but extensible write layer, and show how you structure code so that **future EMRs don’t become one-off exceptions**.

We expect the implementation to work, but just as importantly, we are evaluating your **taste**, your **abstraction instincts**, and your **ability to build something that scales past a single endpoint**.

---

## **Your Task**

Your assignment is to implement **Visit Note Posting** for WellSky in a way that can clearly support other EMRs later.

You are given:

- A file capturing the relevant WellSky network traffic, and screenshot of product context
    
    https://avasandbox.clearcareonline.com/dashboard/live/
    
    [zingage-trace_dt_post_visit_note_20251210-204105.zip](attachment:db044d05-f274-4eb6-a0eb-be163587a5e2:zingage-trace_dt_post_visit_note_20251210-204105.zip)
    
- Credentials for a sandbox account
    - https://share.1password.com/s#MTPdq9HEy9ArvFFrzaFXI89RQl1EPalXa9RQEymc2IE

Your responsibilities:

### **1. Reverse-Engineer the Flow**

Identify the network sequence required to post a visit note in WellSky.

You should determine:

- How authentication works
- What request(s) actually perform the write
- What fields matter and which do not
- How the system behaves across retries or multiple calls

You **must** also reverse-engineer the login endpoint to support your CLI.

### **2. Build a Generic Write Handler**

Implement a **visit note write handler** that:

- Accepts a canonical input shape
- Produces the correct WellSky request(s)
- Is structured so that a second EMR can be added without refactoring the whole system

This is not a one-off script.

Think of it as the starting point for how our agent will write to many EMRs without carrying around divergent schemas.

### **3. Create a CLI Harness**

Build a simple CLI command (Node/TS) that:

- Logs in using sandbox credentials
- Executes the visit note write operation
- Prints structured output suitable for debugging

Nothing fancy — but it should be clean, predictable, and obvious how to extend.

### **4. Write Fixture-Based Tests**

Add a test that validates the **request shape** your handler emits.

A snapshot or fixture-based test is fine.

We want confidence that future changes won’t silently break the contract.

### **5. Submit a Short Video Walkthrough (5–10 minutes)**

Walk us through:

- How you read the HAR and isolated the real logic
- How you structured the handler
- How you approached extensibility
- What you would change if we added AxisCare or AlayaCare next week

This doesn’t need to be polished. We care about your reasoning.

---

## **What We’re Evaluating**

This challenge is intentionally open enough for you to show us how you think.

We’re assessing:

### **Technical Skill**

- Your understanding of web session mechanics
- How you isolate the essential write logic
- Code clarity, error handling, and test discipline

### **Abstraction & Extensibility**

You should assume:

- We support multiple EMRs
- Each one has different models, constraints, and endpoints
- Our AI agent should not need handcrafted knowledge of each system

We want to see a design that can evolve without turning into 20 different ad-hoc implementations.

### **Taste & Judgment**

This is the biggest signal.

We want to see how you balance:

- Simplicity vs flexibility
- What belongs in the handler vs the schema vs the CLI
- What must be generic vs what can be EMR-specific
- How you encode assumptions so future engineers don’t get trapped by them

---

## **Deliverables**

Please send us:

1. Your code in a GitHub repo or zip
2. Instructions for running the CLI
3. Fixture-based tests
4. A 5 minute short video walkthrough (Loom, screen recording, etc.)

Expected time: **3–4 hours**.