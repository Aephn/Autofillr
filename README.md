# Autofillr

***NOTE: This is probably not the safest extension, so don't use it for real passwords to sensitive accounts.***

![image.png](image.png)
![image.png](image2.png)


A small browser extension that fills in job-application login forms for you.

I built it because I was applying to a lot of jobs and kept running into the same damn issue of having to fill out login info. Tools like Simplify help with the bulk of the application, but they don’t handle the login step at all. So every time I hit a company’s careers page I had to get my password from my vault, paste in both fields, and then start the application.

This extension stores your credentials for the session and fills the login fields on the current tab when you click fill so no more switching to your password manager and copying over one more time.

Credentials are kept in session storage and clear when you close the browser (or when you hit Clear), so nothing is kept around long-term.
