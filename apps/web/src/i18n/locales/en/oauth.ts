export const oauth = {
    authorize: {
        title: "Sign in with Kontestis",
        heading: "Continue to <b>{{client}}</b>?",
        returnsTo: "You will be sent back to <b>{{host}}</b>",
        switchAccount: "Switch account",
        shares: {
            title: "What this application will see",
            identity: "Your name, email address and profile picture",
            memberships: "Your organisations and contests, and what you may do in them",
            readOnly: "It cannot see your password, submit solutions or change anything here",
        },
        continue: "Continue as {{name}}",
        cancel: "Cancel",
        redirecting: "Taking you back to {{client}}…",
        failed: "The sign-in could not be completed. Try again.",
        invalidTitle: "This sign-in link is not valid",
        invalidDescription:
            "Kontestis does not recognise the application that sent you here. Go back to it and start again.",
        unavailableTitle: "Could not check this application",
        unavailableDescription: "Kontestis did not answer. Check your connection and try again.",
        home: "Open Kontestis",
    },
};
