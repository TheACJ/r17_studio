const validator = require('@app-core/validator');
const { throwAppError, ERROR_CODE } = require('@app-core/errors');
const { appLogger } = require('@app-core/logger');
const CreatorCardRepo = require('@app/repository/creator-card');
const { CreatorCardMessages } = require('@app/messages');

const getCardSpec = `root {
  slug string
  access_code? string
}`;

const parsedGetCardSpec = validator.parse(getCardSpec);

async function getCard(serviceData, options = {}) {
  const validatedData = validator.validate(serviceData, parsedGetCardSpec);
  let result;

  try {
    const card = await CreatorCardRepo.findOne({
      query: { slug: validatedData.slug },
      options: { session: options.session },
    });

    // 1. If no card with that slug exists or deleted !== null
    // Note: since findOne factory does not auto-filter deleted:null because paranoid:false, we check manually
    if (!card || card.deleted !== null) {
      throwAppError(CreatorCardMessages.CARD_NOT_FOUND, ERROR_CODE.NF01);
    }

    // 2. If the card exists but its status is draft
    if (card.status === 'draft') {
      throwAppError(CreatorCardMessages.CARD_DRAFT, ERROR_CODE.NF02);
    }

    // 3. If the card is private and no access_code was supplied
    if (card.access_type === 'private' && !validatedData.access_code) {
      throwAppError(CreatorCardMessages.ACCESS_CODE_MISSING, ERROR_CODE.AC03);
    }

    // 4. If the card is private and the supplied access_code does not match
    if (card.access_type === 'private' && card.access_code !== validatedData.access_code) {
      throwAppError(CreatorCardMessages.ACCESS_CODE_INVALID, ERROR_CODE.AC04);
    }

    result = {
      id: card._id,
      ...card,
    };
    delete result._id;
    delete result.__v;

    // 5. Omit access_code from retrieval responses
    delete result.access_code;
  } catch (error) {
    if (!error.isApplicationError) {
      appLogger.errorX(error, 'get-card-service-error');
    }
    throw error;
  }

  return result;
}

module.exports = getCard;
