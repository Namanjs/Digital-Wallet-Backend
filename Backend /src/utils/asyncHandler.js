const asyncHandler = (requestHandler) => {
    return (req, res, next) => {
        Promise
            .resolve(requestHandler(req, res, next))
            .catch((err) => next(err))//Catches the error and sent it to Express(next(err))
    }
}

export { asyncHandler }