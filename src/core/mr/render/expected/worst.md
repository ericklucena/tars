## Summary

**Ticket:** A\_B-1: Sign in \*from\* the \[web\] client (also A\_B-2, C\*D-3)

A longer summary.

It has two paragraphs and a list:

- one
- two

## Approach

A longer approach with *emphasis*, a `code span` and a | pipe.

1. first
2. second

> a quote

**Before**

```mermaid
flowchart LR
  n1["Login *page*"]
  n2[("Users #124; table")]
  n1 -->|"reads [directly]"| n2
```

**After**

```mermaid
flowchart LR
  n1["Login *page*"]
  n2["User `service`"]
  n3[("Users #124; table")]
  n1 -->|"calls"| n2
  n2 -.->|"reads"| n3
```

<details>
<summary>Changes (10 areas)</summary>

**Area \`1\` \| x\_1**
- Change 1 of area 1
- Change 2 of area 1
- Change 3 of area 1
- Change 4 of area 1
- Change 5 of area 1
- Change 6 of area 1
- Change 7 of area 1
- Change 8 of area 1
- Change 9 of area 1
- Change 10 of area 1
- Change 11 of area 1
- Change 12 of area 1
- Change 13 of area 1
- Change 14 of area 1
- Change 15 of area 1

**Area \`2\` \| x\_2**
- Change 1 of area 2
- Change 2 of area 2
- Change 3 of area 2
- Change 4 of area 2
- Change 5 of area 2
- Change 6 of area 2
- Change 7 of area 2
- Change 8 of area 2
- Change 9 of area 2
- Change 10 of area 2
- Change 11 of area 2
- Change 12 of area 2
- Change 13 of area 2
- Change 14 of area 2
- Change 15 of area 2

**Area \`3\` \| x\_3**
- Change 1 of area 3
- Change 2 of area 3
- Change 3 of area 3
- Change 4 of area 3
- Change 5 of area 3
- Change 6 of area 3
- Change 7 of area 3
- Change 8 of area 3
- Change 9 of area 3
- Change 10 of area 3
- Change 11 of area 3
- Change 12 of area 3
- Change 13 of area 3
- Change 14 of area 3
- Change 15 of area 3

**Area \`4\` \| x\_4**
- Change 1 of area 4
- Change 2 of area 4
- Change 3 of area 4
- Change 4 of area 4
- Change 5 of area 4
- Change 6 of area 4
- Change 7 of area 4
- Change 8 of area 4
- Change 9 of area 4
- Change 10 of area 4
- Change 11 of area 4
- Change 12 of area 4
- Change 13 of area 4
- Change 14 of area 4
- Change 15 of area 4

**Area \`5\` \| x\_5**
- Change 1 of area 5
- Change 2 of area 5
- Change 3 of area 5
- Change 4 of area 5
- Change 5 of area 5
- Change 6 of area 5
- Change 7 of area 5
- Change 8 of area 5
- Change 9 of area 5
- Change 10 of area 5
- Change 11 of area 5
- Change 12 of area 5
- Change 13 of area 5
- Change 14 of area 5
- Change 15 of area 5

**Area \`6\` \| x\_6**
- Change 1 of area 6
- Change 2 of area 6
- Change 3 of area 6
- Change 4 of area 6
- Change 5 of area 6
- Change 6 of area 6
- Change 7 of area 6
- Change 8 of area 6
- Change 9 of area 6
- Change 10 of area 6
- Change 11 of area 6
- Change 12 of area 6
- Change 13 of area 6
- Change 14 of area 6
- Change 15 of area 6

**Area \`7\` \| x\_7**
- Change 1 of area 7
- Change 2 of area 7
- Change 3 of area 7
- Change 4 of area 7
- Change 5 of area 7
- Change 6 of area 7
- Change 7 of area 7
- Change 8 of area 7
- Change 9 of area 7
- Change 10 of area 7
- Change 11 of area 7
- Change 12 of area 7
- Change 13 of area 7
- Change 14 of area 7
- Change 15 of area 7

**Area \`8\` \| x\_8**
- Change 1 of area 8
- Change 2 of area 8
- Change 3 of area 8
- Change 4 of area 8
- Change 5 of area 8
- Change 6 of area 8
- Change 7 of area 8
- Change 8 of area 8
- Change 9 of area 8
- Change 10 of area 8
- Change 11 of area 8
- Change 12 of area 8
- Change 13 of area 8
- Change 14 of area 8
- Change 15 of area 8

**Area \`9\` \| x\_9**
- Change 1 of area 9
- Change 2 of area 9
- Change 3 of area 9
- Change 4 of area 9
- Change 5 of area 9
- Change 6 of area 9
- Change 7 of area 9
- Change 8 of area 9
- Change 9 of area 9
- Change 10 of area 9
- Change 11 of area 9
- Change 12 of area 9
- Change 13 of area 9
- Change 14 of area 9
- Change 15 of area 9

**Area \`10\` \| x\_10**
- Change 1 of area 10
- Change 2 of area 10
- Change 3 of area 10
- Change 4 of area 10
- Change 5 of area 10
- Change 6 of area 10
- Change 7 of area 10
- Change 8 of area 10
- Change 9 of area 10
- Change 10 of area 10
- Change 11 of area 10
- Change 12 of area 10
- Change 13 of area 10
- Change 14 of area 10
- Change 15 of area 10

</details>

## Reviewer guide

Read in this order:
1. ``src/we`ird|dir/File1.java``: note 1
2. ``src/we`ird|dir/File2.java``: note 2
3. ``src/we`ird|dir/File3.java``: note 3
4. ``src/we`ird|dir/File4.java``: note 4
5. ``src/we`ird|dir/File5.java``: note 5

Can be skipped:
- ``build/we`ird|dir/bundle1.js``: built *bundle* 1
- ``build/we`ird|dir/bundle2.js``: built *bundle* 2
- ``build/we`ird|dir/bundle3.js``: built *bundle* 3
- ``build/we`ird|dir/bundle4.js``: built *bundle* 4
- ``build/we`ird|dir/bundle5.js``: built *bundle* 5
- ``build/we`ird|dir/bundle6.js``: built *bundle* 6
- ``build/we`ird|dir/bundle7.js``: built *bundle* 7
- ``build/we`ird|dir/bundle8.js``: built *bundle* 8
- ``build/we`ird|dir/bundle9.js``: built *bundle* 9
- ``build/we`ird|dir/bundle10.js``: built *bundle* 10

What matters:
- Point 1
- Point 2
- Point 3
- Point 4
- Point 5

Questions for the reviewer:
- Question 1 with `code`?
- Question 2 with a | pipe?
- Question 3 with *stars*?

## Known issues

- Issue 1 with `code`
- Issue 2 with a | pipe
- Issue 3 with *stars*
- Issue 4
- Issue 5

## How it was tested

- Test file `src/test/T1.java`: covers it
- Test file `src/test/T2.java`: covers it
- Test file `src/test/T3.java`: covers it
- Test file `src/test/T4.java`: covers it
- Test file `src/test/T5.java`: covers it
- Commit `1111111` commit\_1 with \*stars\* and \[brackets\]: ran them
- Commit `2222222` commit\_2 with \*stars\* and \[brackets\]: ran them
- Commit `3333333` commit\_3 with \*stars\* and \[brackets\]: ran them
- Commit `4444444` commit\_4 with \*stars\* and \[brackets\]: ran them
- Commit `5555555` commit\_5 with \*stars\* and \[brackets\]: ran them

Notes.

## Risk and rollback

**Risk: high.** Everything depends on it.

**Rollback:** Revert, then run the migration down script.

## Migrations and deployment

Run the migration first.

```mermaid
erDiagram
  t1["user [accounts]"] {
    int id PK
  }
  t2["login session"] {
    int id PK
    int user_id FK "owner (cascade)"
  }
  t3["device"]
  t1 ||..o{ t2 : "opens"
  t2 }o..o| t3 : "from"
```

## Screenshots

- [ ] Screen 1
- [ ] Screen 2
- [ ] Screen 3
- [ ] Screen 4
- [ ] Screen 5
