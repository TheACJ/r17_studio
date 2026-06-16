const { createHandler } = require('@app-core/server');
const createCardService = require('@app/services/creator-cards/create');
const { CreatorCardMessages } = require('@app/messages');

module.exports = createHandler({
  path: '/',
  method: 'post',
  middlewares: [],
  async handler(rc, helpers) {
    const payload = rc.body;
    const response = await createCardService(payload);

    return {
      status: helpers.http_statuses.HTTP_200_OK,
      message: CreatorCardMessages.CARD_CREATED,
      data: response,
    };
  },
});
