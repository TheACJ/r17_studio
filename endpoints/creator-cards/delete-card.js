const { createHandler } = require('@app-core/server');
const deleteCardService = require('@app/services/creator-cards/delete');
const { CreatorCardMessages } = require('@app/messages');

module.exports = createHandler({
  path: '/:slug',
  method: 'delete',
  middlewares: [],
  async handler(rc, helpers) {
    const { slug } = rc.params;
    const payload = { slug, ...rc.body };

    const response = await deleteCardService(payload);

    return {
      status: helpers.http_statuses.HTTP_200_OK,
      message: CreatorCardMessages.CARD_DELETED,
      data: response,
    };
  },
});
