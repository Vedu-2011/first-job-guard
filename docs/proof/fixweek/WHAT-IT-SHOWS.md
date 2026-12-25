## What this shows

- **Plain AI is about as good at making a week that passes.** On the second checker it passed 295 of 300 and the solver 293 of 300. The two disagree
  on 4 weeks (3 for the AI, 1 for the solver), which could be chance. I do **not** claim the solver makes more legal weeks than AI.
- **The solver changes less.** It changed as little as anyone in all 300 weeks. Nobody found a smaller change that passes. The plain AI's answer passed the
  engine but changed more in 18 weeks (15 are in the table below; in the other 3, the Illinois weeks, the solver fails the second checker). The trim rule did in 44.
- **The other differences are how it runs, not how right it is.** The solver runs in the browser, works with no internet, costs nothing, answers
  in milliseconds, and the app shows the law for each problem it fixed. The AI call needs the internet and cost about 1 cent a week.
- **In all 7 weeks where the second checker says no, the app shows "I can't tell" about that same rule.** It does not call those weeks clean.
  - *Michigan, 4 weeks.* The law says "not more than 3 hours per day during a week when school is in session." The second checker counts Saturday and Sunday
    too. The app isn't sure a day off counts, so it warns and leaves that day alone. The plain AI left the same 4 weeks over the limit. The second
    checker's reading looks like the plainer one, so the app may be too careful here.
  - *Illinois, 3 weeks.* Work plus school may be 8 hours at most on a school day. The app doesn't ask how long the school day is, so it checks the 3-hour limit and
    warns about the rest. The plain AI cut those days to 1 hour, and that passed.
- **The plain AI's 2 engine misses are both in Pennsylvania, and it left both weeks unchanged.** One is 33.75 hours in a school week with a limit of 28. The other is a
  Friday shift that ends at 1 a.m. The app counts that as past the midnight limit, but its own rule note says a night before a day off may be allowed until
  1 a.m. So the AI may be right about that one.

## What this does not show

- That a real teen's week is legal. The weeks are made up, meal breaks and job tasks are left out, and no lawyer has checked anything.
- That both checkers are right. They were written apart, but from the same rule quotes. A quote that is wrong or missing is wrong for both.
- How it does on a clean week, on a photo of a schedule, or with a boss who can't move a shift.
- One thing the test did not reach: when the smallest change would skip every shift, the screen offers new hours that keep some work and says so.
  That happened in 0 of these 300 weeks. It is covered by unit tests only.
