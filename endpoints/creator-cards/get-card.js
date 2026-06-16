const { createHandler } = require('@app-core/server');
const getCardService = require('@app/services/creator-cards/get');
const { CreatorCardMessages } = require('@app/messages');

module.exports = createHandler({
  path: '/:slug',
  method: 'get',
  middlewares: [],
  async handler(rc, helpers) {
    const { slug } = rc.params;

    const response = await getCardService({ slug, access_code: rc.query.access_code });

    return {
      status: helpers.http_statuses.HTTP_200_OK,
      message: CreatorCardMessages.CARD_RETRIEVED,
      data: response,
    };
  },
});
