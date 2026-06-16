const validator = require('@app-core/validator');
const { throwAppError, ERROR_CODE } = require('@app-core/errors');
const { appLogger } = require('@app-core/logger');
const CreatorCardRepo = require('@app/repository/creator-card');
const { CreatorCardMessages } = require('@app/messages');

const createCardSpec = `root {
  title string<minlength:3|maxlength:100>
  description? string<maxlength:500>
  slug? string<minlength:5|maxlength:50>
  creator_reference string<length:20>
  links[]? {
    title string<minlength:1|maxlength:100>
    url string<maxlength:200>
  }
  service_rates? {
    currency string(NGN|USD|GBP|GHS)
    rates[] {
      name string<minlength:3|maxlength:100>
      description? string<maxlength:250>
      amount number<min:1>
    }
  }
  status string(draft|published)
  access_type? string(public|private)
  access_code? string<length:6>
}`;

const parsedCreateCardSpec = validator.parse(createCardSpec);

function generateRandomSuffix(length = 6) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

function generateSlug(title) {
  return title
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-_]/g, '');
}

async function createCard(serviceData, options = {}) {
  const validatedData = validator.validate(serviceData, parsedCreateCardSpec);
  let result;

  try {
    // Manual validation for links URL
    if (validatedData.links) {
      validatedData.links.forEach((link) => {
        if (!link.url.startsWith('http://') && !link.url.startsWith('https://')) {
          throwAppError(CreatorCardMessages.INVALID_URL, ERROR_CODE.VALIDATIONERR);
        }
      });
    }

    // Ensure rates array is non-empty if service_rates is present
    if (
      validatedData.service_rates &&
      (!validatedData.service_rates.rates || validatedData.service_rates.rates.length === 0)
    ) {
      throwAppError(CreatorCardMessages.RATES_REQUIRED, ERROR_CODE.VALIDATIONERR);
    }

    // Ensure amount is an integer
    if (validatedData.service_rates && validatedData.service_rates.rates) {
      validatedData.service_rates.rates.forEach((rate) => {
        if (!Number.isInteger(rate.amount)) {
          throwAppError(CreatorCardMessages.AMOUNT_INTEGER, ERROR_CODE.VALIDATIONERR);
        }
      });
    }

    // Enforce access_code rules
    const accessType = validatedData.access_type || 'public';
    if (accessType === 'private') {
      if (!validatedData.access_code) {
        throwAppError(CreatorCardMessages.ACCESS_CODE_REQUIRED, ERROR_CODE.AC01);
      }
      if (!/^[a-zA-Z0-9]{6}$/.test(validatedData.access_code)) {
        throwAppError(CreatorCardMessages.INVALID_ACCESS_CODE_FORMAT, ERROR_CODE.VALIDATIONERR);
      }
    } else if (validatedData.access_code !== undefined) {
      throwAppError(CreatorCardMessages.ACCESS_CODE_PUBLIC_ERROR, ERROR_CODE.AC05);
    }

    // Handle slug
    let finalSlug = validatedData.slug;
    if (!finalSlug) {
      finalSlug = generateSlug(validatedData.title);
      if (finalSlug.length < 5) {
        finalSlug += `-${generateRandomSuffix(6)}`;
      } else {
        // Check if it exists
        const existing = await CreatorCardRepo.findOne({ query: { slug: finalSlug } });
        if (existing) {
          finalSlug += `-${generateRandomSuffix(6)}`;
        }
      }
    } else {
      // Validate custom slug
      if (!/^[a-zA-Z0-9-_]+$/.test(finalSlug)) {
        throwAppError(CreatorCardMessages.INVALID_SLUG_CHARS, ERROR_CODE.VALIDATIONERR);
      }
      const existing = await CreatorCardRepo.findOne({ query: { slug: finalSlug } });
      if (existing) {
        throwAppError(CreatorCardMessages.SLUG_TAKEN, ERROR_CODE.SL02);
      }
    }

    // Create object
    const cardData = {
      ...validatedData,
      slug: finalSlug,
      access_type: accessType,
      deleted: null,
    };

    const newCard = await CreatorCardRepo.create(cardData, { session: options.session });

    result = {
      id: newCard._id,
      ...newCard,
    };
    delete result._id;
    delete result.__v;
  } catch (error) {
    if (!error.isApplicationError) {
      appLogger.errorX(error, 'create-card-service-error');
    }
    throw error;
  }

  return result;
}

module.exports = createCard;
