class ApiError extends Error {
    constructor( //Constructor runs automatically when ApiError is called
        statusCode, //required; response while calling (500,401,400 etc)
        message= "Something went wrong", //Optional; message that will be displayed
        errors = [],//Array for multiple validation errors: ["Email invalid", "Password too short"]
        stack = "" //Stack trace all the activites happening and give the last function that run before error, like stack LIFO
    ){
        super(message)//This calls the constructor of the Parent(Error), we pass the message up to the chain to parent to do its internal job.
        this.statusCode = statusCode
        this.data = null
        this.message = message
        this.success = false;
        this.errors = errors
        //We attach the fields direclty to the error object.

        if (stack) {
            this.stack = stack
        } else{
            Error.captureStackTrace(this, this.constructor)//This tells the trace to start here but exclude the constructor code itself (to keep the trace clean)
        }

    }
}

export {ApiError}