const validator = require('@app-core/validator');
const { throwAppError, ERROR_CODE } = require('@app-core/errors');
const { appLogger } = require('@app-core/logger');
const CreatorCardRepo = require('@app/repository/creator-card');
const { CreatorCardMessages } = require('@app/messages');

const deleteCardSpec = `root {
  slug string
  creator_reference string<length:20>
}`;

const parsedDeleteCardSpec = validator.parse(deleteCardSpec);

async function deleteCard(serviceData, options = {}) {
  const validatedData = validator.validate(serviceData, parsedDeleteCardSpec);
  let result;

  try {
    const card = await CreatorCardRepo.findOne({
      query: { slug: validatedData.slug },
      options: { session: options.session },
    });

    if (!card || card.deleted !== null) {
      throwAppError(CreatorCardMessages.CARD_NOT_FOUND, ERROR_CODE.NF01);
    }

    if (card.creator_reference !== validatedData.creator_reference) {
      throwAppError(CreatorCardMessages.CARD_NOT_FOUND, ERROR_CODE.NF01);
    }

    const deleteTime = Date.now();
    await CreatorCardRepo.updateOne({
      query: { _id: card._id },
      updateValues: {
        deleted: deleteTime,
        updated: deleteTime,
      },
      options: { session: options.session },
    });

    result = {
      id: card._id,
      ...card,
      deleted: deleteTime,
      updated: deleteTime,
    };
    delete result._id;
    delete result.__v;
  } catch (error) {
    if (!error.isApplicationError) {
      appLogger.errorX(error, 'delete-card-service-error');
    }
    throw error;
  }

  return result;
}

module.exports = deleteCard;
