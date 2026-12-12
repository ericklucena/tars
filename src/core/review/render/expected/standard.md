# Review of `feature/ABC-123-login`

**Do not merge.** One SQL injection in the user lookup. The rest is minor.

| | |
|---|---|
| Target | branch `feature/ABC-123-login` against `origin/main` (`1111111..3333333`) |
| Changes | 3 files, +72 -7 |
| Level | standard |
| Findings | blocker 1 · minor 2 |
| Verification | 1 finding dropped |
| Created | 2026-12-10T14:30:05+01:00 · TARS 0.3.0 · schema 1.0 |

## Findings

### F1 · blocker · User input concatenated into SQL

`src/main/java/app/UserRepo.java:42-44` · security · confidence high · rule `baseline/security#injection`

`name` comes from the request and is appended to the query, so a crafted name changes the statement.

```java
String sql = "select * from users where name = '" + name + "'";
```

**Suggestion:** Bind the value as a parameter.

### F2 · minor · Debug print left in

`src/main/java/app/UserService.java:31` · general · confidence high · rule `baseline/general#debug-leftovers`

The lookup prints the query to standard output.

```java
System.out.println(sql);
```

### F3 · minor · Name says less than the method does

`src/main/java/app/UserService.java:50-58` · maintainability · confidence medium · rule `baseline/general`

`find` also creates the user when none exists.

```java
public User find(String name) { … userRepo.save(new User(name)) … }
```

## Sources

Stacks: java, java-spring

- project: `AGENTS.md`
- stack: `tars:profiles/java/security.md`
- baseline: `tars:profiles/baseline/general.md`
